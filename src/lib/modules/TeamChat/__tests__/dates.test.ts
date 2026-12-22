import { describe, expect, it } from 'vitest'
import {
    dayKeyOf,
    dayLabel,
    documentDateLabel,
    fullDateTimeLabel,
    isValidDate,
    listTimeLabel,
    messageTimeLabel
} from '../utils/dates'

// Martes 22 dic 2026, 12:00 m en Bogotá.
const NOW = new Date('2026-12-22T17:00:00.000Z')

describe('fechas de Chats en hora de Colombia', () => {
    it.each([
        ['2026-12-22T14:41:00.000Z', '9:41 am'],
        ['2026-12-22T05:00:00.000Z', '12:00 am'],
        ['2026-12-21T18:05:00.000Z', 'Ayer'],
        ['2026-12-18T15:00:00.000Z', 'Vie'],
        ['2026-12-01T15:00:00.000Z', '1 dic'],
        ['2025-05-27T15:00:00.000Z', '27 may 2025']
    ])('lista de chats %s → %s', (iso, expected) => {
        expect(listTimeLabel(iso, NOW)).toBe(expected)
    })

    it('separa los días y agrupa por el día de Colombia', () => {
        expect(dayLabel('2026-12-22T15:00:00.000Z', NOW)).toBe('Hoy')
        expect(dayLabel('2026-12-21T15:00:00.000Z', NOW)).toBe('Ayer')
        expect(dayLabel('2026-12-07T15:00:00.000Z', NOW)).toBe('Lunes 7 de diciembre')
        expect(dayLabel('2025-12-07T15:00:00.000Z', NOW)).toBe('Domingo 7 de diciembre de 2025')
        expect(dayKeyOf('2026-12-23T03:00:00.000Z')).toBe('2026-12-22')
    })

    it('fechas de facturas', () => {
        expect(documentDateLabel('2026-12-23T03:00:00.000Z', NOW)).toBe('22 dic')
        expect(fullDateTimeLabel('2026-12-22T20:05:00.000Z')).toBe('22/12/2026 3:05 pm')
        expect(messageTimeLabel('2026-12-22T17:00:00.000Z')).toBe('12:00 pm')
    })

    it.each(['', 'no-es-fecha'])('una fecha inválida ("%s") queda vacía', (iso) => {
        expect(isValidDate(iso)).toBe(false)
        for (const label of [listTimeLabel, dayLabel, documentDateLabel]) {
            expect(label(iso, NOW)).toBe('')
        }
        expect(messageTimeLabel(iso)).toBe('')
        expect(fullDateTimeLabel(iso)).toBe('')
        expect(dayKeyOf(iso)).toBe('')
    })
})
