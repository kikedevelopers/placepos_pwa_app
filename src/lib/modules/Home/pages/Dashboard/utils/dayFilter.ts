/**
 * Fecha elegida en las tarjetas del inicio. `null` = hoy: así la tarjeta sigue
 * al día en curso si la app queda abierta pasada la medianoche. El "hoy" es el
 * de Bogotá, el mismo que usa pos_api para agrupar las ventas.
 */
import { bogotaParts, shortDateLabel } from '$lib/utils/bogotaTime'

export type DaySelection = string | null

export const MIN_DAY = '2000-01-01'

const DAY_MS = 86_400_000
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const pad = (n: number): string => String(n).padStart(2, '0')

export const todayKey = (now: number = Date.now()): string => {
    const { year, month, day } = bogotaParts(now)!
    return `${year}-${pad(month + 1)}-${pad(day)}`
}

const toUtcMs = (key: string): number => Date.parse(`${key}T00:00:00Z`)

/** Falso para formatos raros y días inexistentes (31 de febrero). */
export const isDayKey = (value: string): boolean => {
    if (!DAY_PATTERN.test(value)) return false
    const ms = toUtcMs(value)
    return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(value)
}

export const shiftDay = (key: string, delta: number): string =>
    new Date(toUtcMs(key) + delta * DAY_MS).toISOString().slice(0, 10)

/**
 * Traduce lo que llega del calendario. Vacío (botón "Borrar") o futuro = hoy; un
 * valor a medio escribir (año "0002") conserva la selección actual.
 */
export const resolveSelection = (
    value: string,
    today: string,
    current: DaySelection
): DaySelection => {
    if (value === '') return null
    if (!isDayKey(value) || value < MIN_DAY) return current
    return value >= today ? null : value
}

/** "Hoy", "Ayer" o "26 dic" (con año si no es el actual). Corto: va junto al título. */
export const dayLabel = (selected: DaySelection, today: string): string => {
    if (selected === null || selected >= today) return 'Hoy'
    if (selected === shiftDay(today, -1)) return 'Ayer'
    // Mediodía en Bogotá: la clave no se corre de día al convertirla.
    const parts = bogotaParts(`${selected}T12:00:00-05:00`)!
    const withYear = selected.slice(0, 4) !== today.slice(0, 4)
    return shortDateLabel(parts, withYear)
}
