import { QueryClient } from '@tanstack/svelte-query'
import { describe, expect, it } from 'vitest'
import type { TeamMessage, TeamMessagesPage } from '$lib/api/requests/teamChat/types'
import {
    applyTeamChatEvent,
    markDeleted,
    hasGap,
    mergeLatest,
    prependOlder,
    trimToLatest
} from '../utils/history'
import { TEAM_CHAT_KEYS } from '../hooks/keys'

const page = (ids: number[], has_more = false): TeamMessagesPage => ({
    messages: ids.map((id) => ({ id, body: `m${id}` }) as TeamMessage),
    has_more,
    peer_last_read_id: 0
})
const ids = (data: TeamMessagesPage) => data.messages.map((m) => m.id)

describe('mergeLatest', () => {
    it('conserva lo antiguo y deja que el servidor mande en lo reciente', () => {
        const merged = mergeLatest(page([1, 2, 3], false), page([3, 4], true))
        expect(ids(merged)).toEqual([1, 2, 3, 4])
        expect(merged.has_more).toBe(false)
    })

    it('sin nada guardado, o sin solaparse con lo antiguo, usa lo recibido', () => {
        expect(mergeLatest(undefined, page([5], true))).toEqual(page([5], true))
        expect(mergeLatest(page([5]), page([5, 6], true)).has_more).toBe(true)
        expect(mergeLatest(page([1]), page([])).messages).toEqual([])
    })
})

describe('prependOlder', () => {
    it('antepone sin duplicar y toma el has_more del tramo anterior', () => {
        const data = prependOlder(page([3, 4], true), page([1, 2, 3], false))
        expect(ids(data)).toEqual([1, 2, 3, 4])
        expect(data.has_more).toBe(false)
    })
})

describe('hasGap', () => {
    it('solo cuando lo nuevo no toca lo guardado y hay más en medio', () => {
        expect(hasGap(page([1, 2]), page([9], true))).toBe(true)
        expect(hasGap(page([1, 2]), page([2, 3], true))).toBe(false)
        expect(hasGap(page([1, 2]), page([9], false))).toBe(false)
        expect(hasGap(undefined, page([9], true))).toBe(false)
        expect(hasGap(page([]), page([9], true))).toBe(false)
    })
})

describe('trimToLatest', () => {
    it('deja los últimos 50 y marca que hay más', () => {
        const long = page(Array.from({ length: 70 }, (_, i) => i + 1))
        expect(ids(trimToLatest(long))).toEqual(ids(long).slice(20))
        expect(trimToLatest(long).has_more).toBe(true)
        const short = page([1])
        expect(trimToLatest(short)).toBe(short)
    })
})

describe('applyTeamChatEvent', () => {
    const key = ['team-chat', 'messages', 9]
    const setup = () => {
        const client = new QueryClient()
        client.setQueryData(key, page([1, 2]))
        return { client, data: () => client.getQueryData<TeamMessagesPage>(key)! }
    }

    it('tacha el mensaje borrado por la otra persona', () => {
        const { client, data } = setup()
        applyTeamChatEvent(client, { reason: 'deleted', message_id: 1 })
        expect(data().messages[0]).toMatchObject({
            deleted: true,
            body: '',
            attachment: null
        })
        expect(data().messages[1].body).toBe('m2')
    })

    it.each([
        null,
        {},
        { reason: 'message', message_id: 1 },
        { reason: 'deleted' },
        { reason: 'deleted', message_id: '1' },
        { reason: 'deleted', message_id: 99 }
    ])('ignora %o', (payload) => {
        const { client, data } = setup()
        const before = data()
        applyTeamChatEvent(client, payload)
        expect(data()).toEqual(before)
    })
})

describe('borrar un mensaje con factura', () => {
    it('quita también la tarjeta', () => {
        const client = new QueryClient()
        const key = TEAM_CHAT_KEYS.messages(9)
        client.setQueryData(key, {
            messages: [{ id: 1, body: '', document: { kind: 'SALE', id: 2 } }],
            has_more: false
        })

        markDeleted(client, 1)

        expect(client.getQueryData<{ messages: object[] }>(key)!.messages[0]).toMatchObject({
            deleted: true,
            document: null
        })
    })
})

describe('markDeleted en un hilo abierto', () => {
    it('tacha el mensaje original y las respuestas que coincidan', () => {
        const client = new QueryClient()
        const key = TEAM_CHAT_KEYS.thread(9, 1)
        client.setQueryData(key, {
            root: { id: 1, body: 'raíz' },
            replies: [
                { id: 2, body: 'a' },
                { id: 3, body: 'b' }
            ]
        })

        markDeleted(client, 2)
        markDeleted(client, 1)

        const data = client.getQueryData<{
            root: { body: string; deleted?: boolean }
            replies: { body: string; deleted?: boolean }[]
        }>(key)
        expect(data?.root).toMatchObject({ body: '', deleted: true })
        expect(data?.replies.map((r) => r.body)).toEqual(['', 'b'])
    })
})
