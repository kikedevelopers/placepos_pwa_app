import type { SaleDetail } from '$lib/api/requests/sales'
import type { PurchaseDetail } from '$lib/api/requests/purchases/types'

export interface TeamContact {
    user_id: number
    name: string
    is_owner: boolean
    role_label: string
    company_id: number
    company_name: string
    last_message: { preview: string; created_at: string; from_me: boolean } | null
    unread_count: number
    is_online: boolean
    /** Desde cuándo está en línea o desconectado; `null` si nunca se ha visto. */
    presence_since: string | null
}

export interface TeamMessage {
    id: number
    body: string
    sender_user_id: number
    client_message_id: string
    created_at: string
    /** Opcionales: un servidor anterior a los adjuntos no los envía. */
    deleted?: boolean
    attachment?: TeamAttachment | null
    /** Factura compartida. */
    document?: TeamSharedDocument | null
    /** Si es una respuesta, el mensaje que abrió el hilo. */
    thread_root_id?: number | null
    /** En el mensaje original: cómo va su hilo. */
    thread?: TeamThreadSummary | null
}

export interface TeamThreadSummary {
    reply_count: number
    unread_count: number
    last_reply_at: string
}

/** Un mensaje con las respuestas de su hilo. */
export interface TeamThreadDetail {
    root: TeamMessage
    replies: TeamMessage[]
    peer_last_read_id: number
    peer_last_delivered_id?: number
}

export type TeamDocumentKind = 'SALE' | 'ORDER' | 'CREDIT' | 'PURCHASE'

export interface TeamSharedDocument {
    kind: TeamDocumentKind
    /** Id de la venta (venta, pedido y crédito) o de la compra. */
    id: number
    number: string
    /** Cliente, o proveedor en las compras. */
    party_name: string
    total: number
    balance: number | null
    date: string
}

export interface TeamShareablePage {
    documents: TeamSharedDocument[]
    has_more: boolean
}

export interface TeamDocumentDetail {
    kind: TeamDocumentKind
    company: {
        name: string
        document_number: string | null
        address: string | null
        email: string | null
        phone_number: string | null
    } | null
    has_notes: boolean
    /** Se puede abrir el visor completo (con las acciones de cada rol). */
    can_manage?: boolean
    sale?: SaleDetail
    purchase?: PurchaseDetail
}

export interface TeamAttachment {
    name: string
    mime: string
    size: number
    /** Ruta relativa al API, firmada y temporal. */
    url: string
}

export interface TeamFilesPage {
    /** Mensajes con adjunto, del más reciente al más antiguo. */
    files: TeamMessage[]
    has_more: boolean
}

export interface TeamSearchResult {
    /** Coincidencias, de la más reciente a la más antigua. */
    messages: TeamMessage[]
    has_more: boolean
}

export interface TeamMessagesPage {
    messages: TeamMessage[]
    has_more: boolean
    peer_last_read_id: number
    peer_last_delivered_id?: number
    /** Hilos con respuestas sin leer, del más reciente al más antiguo. */
    unread_thread_ids?: number[]
}

export interface TeamChatSettings {
    /** Los empleados ven a las personas de otras sucursales. */
    cross_branch_enabled: boolean
    /** Solo el dueño. */
    can_edit: boolean
}
