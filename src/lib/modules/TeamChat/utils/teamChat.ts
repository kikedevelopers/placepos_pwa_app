import { dayKeyOf, dayLabel, isValidDate, sinceLabel } from './dates'
import type {
    TeamContact,
    TeamMessage,
    TeamSharedDocument,
    TeamThreadSummary
} from '$lib/api/requests/teamChat/types'
import { resolveImageSrc } from '$lib/utils/productImage'
import { TEAM_MESSAGE_MAX_LENGTH } from '../constants'
import { fileKind } from './attachments'

// Lógica pura de Chats (sin React) para poder probarla.

export const presenceLabel = (
    contact: Pick<TeamContact, 'is_online' | 'presence_since'>,
    now: Date = new Date()
): string => {
    const state = contact.is_online ? 'En línea' : 'Desconectado'
    if (!contact.presence_since || !isValidDate(contact.presence_since)) {
        return contact.is_online ? state : 'Aún no se ha conectado'
    }
    return `${state} desde ${sinceLabel(contact.presence_since, now)}`
}

const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Busca por nombre, rol o sucursal, sin importar tildes ni mayúsculas. */
export const filterContacts = (contacts: TeamContact[], search: string): TeamContact[] => {
    const needle = fold(search.trim())
    if (!needle) return contacts
    return contacts.filter((c) =>
        fold(`${c.name} ${c.role_label} ${c.company_name}`).includes(needle)
    )
}

/** Texto listo para enviar, o `null` si está vacío o se pasa del límite. */
export const sendableBody = (text: string): string | null => {
    const body = text.trim()
    return body && body.length <= TEAM_MESSAGE_MAX_LENGTH ? body : null
}

export interface OutgoingMessage {
    client_message_id: string
    user_id: number
    body: string
    status: 'sending' | 'error'
    created_at: string
    file?: File
    /** Vista previa local de una foto mientras sube. */
    preview_url?: string
    /** Factura que se está compartiendo. */
    document?: TeamSharedDocument
    /** Va dentro del hilo de este mensaje. */
    thread_root_id?: number
}

export interface BubbleData {
    key: string
    body: string
    created_at: string
    mine: boolean
    status: 'sending' | 'error' | 'sent' | 'delivered' | 'seen'
    client_message_id: string
    /** `null` mientras el servidor no lo ha confirmado. */
    id: number | null
    deleted: boolean
    attachment: {
        name: string
        size: number
        src: string | null
        is_image: boolean
    } | null
    document: TeamSharedDocument | null
    thread: TeamThreadSummary | null
}

export interface Receipts {
    read: number
    delivered: number
}

const statusOf = (id: number, receipts: Receipts): BubbleData['status'] => {
    if (id <= receipts.read) return 'seen'
    return id <= receipts.delivered ? 'delivered' : 'sent'
}

export type TeamThreadItem =
    | { type: 'day'; key: string; label: string }
    | {
          type: 'message'
          key: string
          bubble: BubbleData
          groupStart: boolean
          groupEnd: boolean
      }

const GROUP_WINDOW_MS = 5 * 60 * 1000

/**
 * El hilo: lo confirmado más lo que aún va de camino, con separador por día y
 * burbujas agrupadas (mismo lado, a menos de 5 minutos).
 */
export const buildTeamThread = (
    messages: TeamMessage[],
    outgoing: OutgoingMessage[],
    peerId: number,
    receipts: Receipts,
    now: Date = new Date(),
    previews: ReadonlyMap<string, string> = new Map(),
    /** `null` = la conversación; un id = las respuestas de ese hilo. */
    threadRootId: number | null = null,
    /** Base del API: los adjuntos llegan como ruta relativa. */
    api_base_url = ''
): TeamThreadItem[] => {
    const confirmed = new Set(messages.map((m) => m.client_message_id))
    const bubbles: BubbleData[] = [
        ...messages.map((m): BubbleData => {
            const mine = m.sender_user_id !== peerId
            const file = m.deleted ? null : (m.attachment ?? null)
            return {
                key: m.client_message_id,
                client_message_id: m.client_message_id,
                id: m.id,
                body: m.body,
                created_at: m.created_at,
                mine,
                status: mine ? statusOf(m.id, receipts) : 'sent',
                deleted: m.deleted === true,
                document: m.deleted ? null : (m.document ?? null),
                thread: m.thread ?? null,
                attachment: file && {
                    name: file.name,
                    size: file.size,
                    // La foto propia recién enviada se sigue pintando desde el equipo.
                    src:
                        previews.get(m.client_message_id) ??
                        resolveImageSrc(file.url, api_base_url) ??
                        null,
                    is_image: file.mime.startsWith('image/')
                }
            }
        }),
        ...outgoing
            .filter(
                (o) =>
                    o.user_id === peerId &&
                    (o.thread_root_id ?? null) === threadRootId &&
                    !confirmed.has(o.client_message_id)
            )
            .map(
                (o): BubbleData => ({
                    key: o.client_message_id,
                    client_message_id: o.client_message_id,
                    body: o.body,
                    created_at: o.created_at,
                    mine: true,
                    status: o.status,
                    id: null,
                    deleted: false,
                    document: o.document ?? null,
                    thread: null,
                    attachment: o.file
                        ? {
                              name: o.file.name,
                              size: o.file.size,
                              src: o.preview_url ?? null,
                              is_image: fileKind(o.file.name) === 'image'
                          }
                        : null
                })
            )
    ]

    const joins = (a: BubbleData | undefined, b: BubbleData | undefined): boolean =>
        !!a &&
        !!b &&
        a.mine === b.mine &&
        dayKeyOf(a.created_at) === dayKeyOf(b.created_at) &&
        Math.abs(Date.parse(b.created_at) - Date.parse(a.created_at)) < GROUP_WINDOW_MS

    const items: TeamThreadItem[] = []
    bubbles.forEach((bubble, index) => {
        const previous = bubbles[index - 1]
        const day = dayKeyOf(bubble.created_at)
        if (!previous || dayKeyOf(previous.created_at) !== day) {
            items.push({
                type: 'day',
                key: `day-${day}`,
                label: dayLabel(bubble.created_at, now)
            })
        }
        items.push({
            type: 'message',
            key: bubble.key,
            bubble,
            groupStart: !joins(previous, bubble),
            groupEnd: !joins(bubble, bubbles[index + 1])
        })
    })
    return items
}
