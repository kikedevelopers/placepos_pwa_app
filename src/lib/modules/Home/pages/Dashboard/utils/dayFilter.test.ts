import { describe, expect, it } from 'vitest'
import { MIN_DAY, dayLabel, isDayKey, resolveSelection, shiftDay, todayKey } from './dayFilter'

const TODAY = '2026-12-28'

describe('todayKey', () => {
    it('usa el día de Bogotá aunque en UTC ya sea mañana', () => {
        expect(todayKey(Date.parse('2026-12-29T04:59:59Z'))).toBe('2026-12-28')
    })

    it('cambia de día a la medianoche de Bogotá', () => {
        expect(todayKey(Date.parse('2026-12-29T05:00:00Z'))).toBe('2026-12-29')
    })
})

describe('shiftDay', () => {
    it.each([
        ['2026-12-28', -1, '2026-12-27'],
        ['2026-03-01', -1, '2026-02-28'],
        ['2028-03-01', -1, '2028-02-29'],
        ['2027-01-01', -1, '2026-12-31'],
        ['2026-12-31', 1, '2027-01-01']
    ])('%s %i → %s', (from, delta, expected) => {
        expect(shiftDay(from, delta)).toBe(expected)
    })
})

describe('isDayKey', () => {
    it('acepta una fecha real', () => expect(isDayKey('2028-02-29')).toBe(true))

    it.each(['', 'ayer', '2026-2-1', '2026-02-31', '2026-13-01', '2027-02-29'])(
        'rechaza "%s"',
        (value) => expect(isDayKey(value)).toBe(false)
    )
})

describe('resolveSelection', () => {
    it('conserva un día pasado', () => {
        expect(resolveSelection('2026-12-20', TODAY, null)).toBe('2026-12-20')
    })

    it.each([TODAY, '2026-12-29', '2030-01-01', ''])('"%s" vuelve a hoy', (value) => {
        expect(resolveSelection(value, TODAY, '2026-12-20')).toBeNull()
    })

    it.each(['0002-12-20', '1999-12-31', 'basura', '2026-02-31'])(
        'ignora "%s" y deja la selección actual',
        (value) => expect(resolveSelection(value, TODAY, '2026-12-20')).toBe('2026-12-20')
    )

    it('admite el límite inferior', () => {
        expect(resolveSelection(MIN_DAY, TODAY, null)).toBe(MIN_DAY)
    })
})

describe('dayLabel', () => {
    it('nombra hoy y ayer', () => {
        expect(dayLabel(null, TODAY)).toBe('Hoy')
        expect(dayLabel('2026-12-27', TODAY)).toBe('Ayer')
    })

    it('trata un futuro como hoy', () => expect(dayLabel('2027-01-05', TODAY)).toBe('Hoy'))

    it('muestra día y mes', () => {
        expect(dayLabel('2026-12-26', TODAY)).toBe('26 dic')
    })

    it('añade el año si no es el actual', () => {
        expect(dayLabel('2025-12-26', TODAY)).toBe('26 dic 2025')
    })
})
