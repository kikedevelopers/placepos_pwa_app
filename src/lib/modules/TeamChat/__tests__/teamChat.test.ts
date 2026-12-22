import { describe, expect, it } from 'vitest'
import {
    buildTeamThread,
    filterContacts,
    presenceLabel,
    sendableBody,
    type OutgoingMessage
} from '../utils/teamChat'
import { addFiles, attachmentError } from '../utils/attachments'
import type { TeamContact, TeamMessage } from '$lib/api/requests/teamChat/types'

// 21 dic 2026, 3:00 pm en Bogotá.
const NOW = new Date('2026-12-21T20:00:00.000Z')

describe('presenceLabel', () => {
    it.each([
        [true, '2026-12-21T14:41:00.000Z', 'En línea desde las 9:41 am'],
        [false, '2026-12-21T18:05:00.000Z', 'Desconectado desde la 1:05 pm'],
        [false, '2026-12-20T23:10:00.000Z', 'Desconectado desde ayer a las 6:10 pm'],
        [true, '2026-12-18T13:00:00.000Z', 'En línea desde el 18 dic a las 8:00 am']
    ])('en línea=%s desde %s', (is_online, presence_since, expected) => {
        expect(presenceLabel({ is_online, presence_since }, NOW)).toBe(expected)
    })

    it('sin hora conocida no la inventa', () => {
        expect(presenceLabel({ is_online: false, presence_since: null }, NOW)).toBe(
            'Aún no se ha conectado'
        )
        expect(presenceLabel({ is_online: true, presence_since: 'x' }, NOW)).toBe('En línea')
    })
})

describe('filterContacts y sendableBody', () => {
    const contacts = [
        { name: 'José Pérez', role_label: 'Cajero', company_name: 'Centro' },
        { name: 'Ana', role_label: 'Vendedor', company_name: 'La 28' }
    ] as TeamContact[]

    it('busca sin tildes, por nombre, rol o sucursal', () => {
        expect(filterContacts(contacts, 'jose')).toHaveLength(1)
        expect(filterContacts(contacts, 'vende')[0].name).toBe('Ana')
        expect(filterContacts(contacts, 'la 28')[0].name).toBe('Ana')
        expect(filterContacts(contacts, '  ')).toHaveLength(2)
        expect(filterContacts(contacts, 'zzz')).toHaveLength(0)
    })

    it('no envía vacío ni demasiado largo', () => {
        expect(sendableBody('  hola  ')).toBe('hola')
        expect(sendableBody('   ')).toBeNull()
        expect(sendableBody('a'.repeat(4001))).toBeNull()
    })
})

describe('buildTeamThread', () => {
    const message = (id: number, sender: number, at: string): TeamMessage => ({
        id,
        sender_user_id: sender,
        body: `m${id}`,
        client_message_id: `c${id}`,
        created_at: at
    })
    const messages = [
        message(1, 9, '2026-12-20T15:00:00.000Z'),
        message(2, 4, '2026-12-21T15:00:00.000Z'),
        message(3, 4, '2026-12-21T15:01:00.000Z'),
        message(4, 4, '2026-12-21T15:30:00.000Z')
    ]
    const bubbles = (outgoing: OutgoingMessage[] = [], read = 2) =>
        buildTeamThread(messages, outgoing, 9, { read, delivered: 0 }, NOW).flatMap((i) =>
            i.type === 'message' ? [i] : []
        )

    it('separa por día, distingue lados, agrupa y marca lo visto', () => {
        const items = buildTeamThread(messages, [], 9, { read: 2, delivered: 0 }, NOW)
        expect(items.flatMap((i) => (i.type === 'day' ? [i.label] : []))).toEqual(['Ayer', 'Hoy'])
        const [theirs, first, second, later] = bubbles()
        expect(theirs.bubble.mine).toBe(false)
        expect(first.bubble).toMatchObject({ mine: true, status: 'seen' })
        expect(second.bubble.status).toBe('sent')
        expect([first.groupStart, first.groupEnd]).toEqual([true, false])
        expect([second.groupStart, second.groupEnd]).toEqual([false, true])
        expect(later.groupStart).toBe(true)
    })

    it('suma lo pendiente de ESTE chat sin duplicar lo ya confirmado', () => {
        const pending = (id: string, user_id: number): OutgoingMessage => ({
            client_message_id: id,
            user_id,
            body: id,
            status: 'sending',
            created_at: '2026-12-21T19:00:00.000Z'
        })
        const keys = bubbles([pending('nuevo', 9), pending('c4', 9), pending('otro', 7)]).map(
            (i) => i.key
        )
        expect(keys).toEqual(['c1', 'c2', 'c3', 'c4', 'nuevo'])
    })
})

describe('adjuntos', () => {
    const named = (name: string, size = 1) => ({ name, size }) as File

    it('acepta imágenes, PDF y Excel; rechaza lo demás', () => {
        for (const name of ['a.JPG', 'a.png', 'a.webp', 'a.gif', 'a.pdf', 'a.xls', 'a.xlsx']) {
            expect(attachmentError(named(name))).toBeNull()
        }
        for (const name of ['a.mp4', 'a.exe', 'a.docx', 'sin_extension']) {
            expect(attachmentError(named(name))).not.toBeNull()
        }
        expect(attachmentError(named('a.pdf', 0))).toMatch(/vacío/)
        expect(attachmentError(named('a.pdf', 4 * 1024 * 1024))).toBeNull()
    })

    it('limita a diez archivos por envío', () => {
        const eleven = Array.from({ length: 11 }, (_, i) => named(`${i}.pdf`))
        const result = addFiles([], eleven)
        expect(result.files).toHaveLength(10)
        expect(result.error).toMatch(/Máximo 10/)
    })

    it('distingue enviado, recibido y leído', () => {
        const message = (id: number): TeamMessage => ({
            id,
            sender_user_id: 1,
            body: 'x',
            client_message_id: `k${id}`,
            created_at: '2026-12-21T10:00:00.000Z'
        })
        const items = buildTeamThread(
            [message(1), message(2), message(3)],
            [],
            9,
            { read: 1, delivered: 2 },
            new Date('2026-12-21T12:00:00.000Z')
        )
        expect(items.flatMap((i) => (i.type === 'message' ? [i.bubble.status] : []))).toEqual([
            'seen',
            'delivered',
            'sent'
        ])
    })
})

describe('adjuntos con ruta relativa', () => {
    const photo: TeamMessage = {
        id: 1,
        sender_user_id: 9,
        body: '',
        client_message_id: 'f1',
        created_at: '2026-12-21T10:00:00.000Z',
        attachment: {
            name: 'a.png',
            mime: 'image/png',
            size: 10,
            url: '/team-chat/files/x?sig=1'
        }
    }
    const src = (previews = new Map<string, string>()) => {
        const items = buildTeamThread(
            [photo],
            [],
            9,
            { read: 0, delivered: 0 },
            new Date(),
            previews,
            null,
            'https://api.test/'
        )
        return items.flatMap((i) => (i.type === 'message' ? [i.bubble.attachment?.src] : []))[0]
    }

    it('se piden al API, no al origen de la PWA', () => {
        expect(src()).toBe('https://api.test/team-chat/files/x?sig=1')
    })

    it('la foto recién enviada se sigue pintando desde el equipo', () => {
        expect(src(new Map([['f1', 'blob:local']]))).toBe('blob:local')
    })
})
