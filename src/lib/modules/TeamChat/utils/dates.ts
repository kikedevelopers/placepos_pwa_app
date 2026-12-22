/** Fechas de Chats en hora de Colombia, con los mismos textos que el escritorio. */
import { bogotaDayNumber, bogotaParts, type BogotaParts } from '$lib/utils/bogotaTime'

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MONTHS = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre'
]

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)
const pad = (n: number): string => String(n).padStart(2, '0')

/** "9:41 am" */
const clock = (p: BogotaParts): string =>
    `${p.hour % 12 || 12}:${pad(p.minute)} ${p.hour < 12 ? 'am' : 'pm'}`

/** "18 dic", con año solo si no es el de `now`. */
const shortDate = (p: BogotaParts, now: Date): string => {
    const year = p.year === bogotaParts(now)!.year ? '' : ` ${p.year}`
    return `${p.day} ${MONTHS[p.month].slice(0, 3)}${year}`
}

const daysAgo = (iso: string, now: Date): number => bogotaDayNumber(now)! - bogotaDayNumber(iso)!

export const isValidDate = (iso: string): boolean => bogotaParts(iso) !== null

/** Lista de chats: hora, "Ayer", día de la semana o fecha. */
export const listTimeLabel = (iso: string, now: Date = new Date()): string => {
    const at = bogotaParts(iso)
    if (!at) return ''
    const days = daysAgo(iso, now)
    if (days === 0) return clock(at)
    if (days === 1) return 'Ayer'
    if (days < 7) return capitalize(WEEKDAYS[at.weekday].slice(0, 3))
    return shortDate(at, now)
}

/** Hora de un mensaje. */
export const messageTimeLabel = (iso: string): string => {
    const at = bogotaParts(iso)
    return at ? clock(at) : ''
}

/** Día Bogotá (YYYY-MM-DD) de un instante. */
export const dayKeyOf = (iso: string): string => {
    const at = bogotaParts(iso)
    return at ? `${at.year}-${pad(at.month + 1)}-${pad(at.day)}` : ''
}

/** Separador de día: "Hoy", "Ayer" o "Lunes 7 de diciembre". */
export const dayLabel = (iso: string, now: Date = new Date()): string => {
    const at = bogotaParts(iso)
    if (!at) return ''
    const days = daysAgo(iso, now)
    if (days === 0) return 'Hoy'
    if (days === 1) return 'Ayer'
    const year = at.year === bogotaParts(now)!.year ? '' : ` de ${at.year}`
    return capitalize(`${WEEKDAYS[at.weekday]} ${at.day} de ${MONTHS[at.month]}${year}`)
}

/** "las 9:41 am", "ayer a la 1:05 pm", "el 18 dic a las 8:00 am". */
export const sinceLabel = (iso: string, now: Date): string => {
    const at = bogotaParts(iso)
    if (!at) return ''
    const time = `${at.hour % 12 === 1 ? 'la' : 'las'} ${clock(at)}`
    const days = daysAgo(iso, now)
    if (days === 0) return time
    if (days === 1) return `ayer a ${time}`
    return `el ${shortDate(at, now)} a ${time}`
}

/** Fecha de una factura en su tarjeta: "22 dic". */
export const documentDateLabel = (iso: string, now: Date = new Date()): string => {
    const at = bogotaParts(iso)
    return at ? shortDate(at, now) : ''
}

/** "22/12/2026 3:05 pm", para elegir la factura a compartir. */
export const fullDateTimeLabel = (iso: string): string => {
    const at = bogotaParts(iso)
    return at ? `${pad(at.day)}/${pad(at.month + 1)}/${at.year} ${clock(at)}` : ''
}
