import { describe, expect, it } from 'vitest'
import type { TeamMessage } from '$lib/api/requests/teamChat/types'
import { searchTerm, snippetParts, splitShared } from '../utils/search'

describe('searchTerm', () => {
    it('recorta espacios y exige al menos 2 letras', () => {
        expect(searchTerm('  ab ')).toBe('ab')
        expect(searchTerm(' a ')).toBeNull()
        expect(searchTerm('')).toBeNull()
    })

    it('no pasa de 100 caracteres', () => {
        expect(searchTerm('x'.repeat(150))).toHaveLength(100)
    })
})

describe('snippetParts', () => {
    const matched = (text: string, term: string) =>
        snippetParts(text, term).find((part) => part.match)?.text

    it('encuentra sin tildes ni mayúsculas y conserva el original', () => {
        expect(matched('Queda CAFÉ molido', 'cafe')).toBe('CAFÉ')
        expect(matched('Peña', 'pena')).toBe('Peña')
    })

    it('no se corre con emojis ni texto descompuesto', () => {
        expect(matched('👍🏽 ok café', 'café')).toBe('café')
        expect(matched('cafe\u0301 listo', 'listo')).toBe('listo')
    })

    it('recorta lo anterior cuando la coincidencia está lejos', () => {
        const parts = snippetParts(`${'a '.repeat(60)}objetivo final`, 'objetivo')
        expect(parts[0].text.startsWith('…')).toBe(true)
        expect(parts[0].text.length).toBeLessThanOrEqual(25)
    })

    it('sin coincidencia o sin término devuelve el texto entero', () => {
        expect(snippetParts('hola\nmundo', 'zzz')).toEqual([{ text: 'hola mundo', match: false }])
        expect(snippetParts('hola', '  ')).toEqual([{ text: 'hola', match: false }])
    })
})

describe('splitShared', () => {
    const file = (id: number, mime: string, deleted = false) =>
        ({
            id,
            deleted,
            attachment: { name: 'x', mime, size: 1, url: '/' }
        }) as TeamMessage

    it('separa fotos de documentos e ignora eliminados y sin adjunto', () => {
        const { photos, documents } = splitShared([
            file(1, 'image/gif'),
            file(2, 'application/pdf'),
            file(3, 'image/png', true),
            { id: 4, attachment: null } as TeamMessage
        ])
        expect(photos.map((m) => m.id)).toEqual([1])
        expect(documents.map((m) => m.id)).toEqual([2])
    })
})
