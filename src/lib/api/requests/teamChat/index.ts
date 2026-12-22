import api from '$lib/api/config'
import type { ApiPayload } from '$lib/api/requests/dashboard/types'
import type {
    TeamChatSettings,
    TeamContact,
    TeamDocumentDetail,
    TeamDocumentKind,
    TeamShareablePage,
    TeamFilesPage,
    TeamMessage,
    TeamMessagesPage,
    TeamSearchResult,
    TeamThreadDetail
} from './types'

const BASE = '/team-chat'

export const getTeamContacts = async (): Promise<TeamContact[]> => {
    const response = await api.get<ApiPayload<TeamContact[]>>(`${BASE}/contacts`)
    return response.data.payload
}

export const getTeamUnreadCount = async (): Promise<number> => {
    const response = await api.get<ApiPayload<{ count?: unknown }>>(`${BASE}/unread-count`)
    const count = Number(response.data.payload?.count)
    return Number.isFinite(count) && count > 0 ? count : 0
}

export const getTeamMessages = async (
    userId: number,
    beforeId?: number | null
): Promise<TeamMessagesPage> => {
    const response = await api.get<ApiPayload<TeamMessagesPage>>(
        `${BASE}/contacts/${userId}/messages`,
        { params: beforeId ? { before_id: beforeId } : undefined }
    )
    return response.data.payload
}

export const getTeamThread = async (userId: number, rootId: number): Promise<TeamThreadDetail> => {
    const response = await api.get<ApiPayload<TeamThreadDetail>>(
        `${BASE}/contacts/${userId}/threads/${rootId}`
    )
    return response.data.payload
}

export const markTeamThreadRead = async (
    userId: number,
    rootId: number,
    upToId: number
): Promise<void> => {
    await api.post(`${BASE}/contacts/${userId}/threads/${rootId}/read`, { up_to_id: upToId })
}

export const getTeamSharedFiles = async (
    userId: number,
    beforeId?: number | null
): Promise<TeamFilesPage> => {
    const response = await api.get<ApiPayload<TeamFilesPage>>(`${BASE}/contacts/${userId}/files`, {
        params: beforeId ? { before_id: beforeId } : undefined
    })
    return response.data.payload
}

export const searchTeamMessages = async (
    userId: number,
    term: string
): Promise<TeamSearchResult> => {
    const response = await api.get<ApiPayload<TeamSearchResult>>(
        `${BASE}/contacts/${userId}/search`,
        { params: { q: term } }
    )
    return response.data.payload
}

export const sendTeamMessage = async (
    userId: number,
    payload: {
        body: string
        client_message_id: string
        document?: { kind: TeamDocumentKind; id: number }
        thread_root_id?: number
    },
    file?: File
): Promise<TeamMessage> => {
    const url = `${BASE}/contacts/${userId}/messages`
    if (!file) {
        const response = await api.post<ApiPayload<TeamMessage>>(url, payload)
        return response.data.payload
    }
    const form = new FormData()
    form.append('body', payload.body)
    form.append('client_message_id', payload.client_message_id)
    if (payload.thread_root_id) form.append('thread_root_id', String(payload.thread_root_id))
    form.append('file', file)
    // Sin Content-Type: el navegador pone el boundary del multipart.
    // El tiempo de espera general (15 s) no alcanza para 4 MB con datos móviles.
    const response = await api.post<ApiPayload<TeamMessage>>(url, form, {
        headers: { 'Content-Type': undefined },
        timeout: 90_000
    })
    return response.data.payload
}

export const deleteTeamMessage = async (userId: number, messageId: number): Promise<void> => {
    await api.delete(`${BASE}/contacts/${userId}/messages/${messageId}`)
}

export const getTeamNotice = async (): Promise<boolean> => {
    const response = await api.get<ApiPayload<{ accepted?: boolean }>>(`${BASE}/notice`)
    return response.data.payload?.accepted === true
}

export const acceptTeamNotice = async (): Promise<void> => {
    await api.post(`${BASE}/notice`)
}

export const markTeamChatRead = async (userId: number, upToId: number): Promise<void> => {
    await api.post(`${BASE}/contacts/${userId}/read`, { up_to_id: upToId })
}

export const getShareableDocuments = async (
    kind: TeamDocumentKind,
    term: string,
    beforeId?: number | null
): Promise<TeamShareablePage> => {
    const response = await api.get<ApiPayload<TeamShareablePage>>(`${BASE}/shareable`, {
        params: { kind, q: term || undefined, before_id: beforeId ?? undefined }
    })
    return response.data.payload
}

export const getSharedDocument = async (messageId: number): Promise<TeamDocumentDetail> => {
    const response = await api.get<ApiPayload<TeamDocumentDetail>>(
        `${BASE}/messages/${messageId}/document`
    )
    return response.data.payload
}

export const getTeamSettings = async (): Promise<TeamChatSettings> => {
    const response = await api.get<ApiPayload<TeamChatSettings>>(`${BASE}/settings`)
    return response.data.payload
}

export const updateTeamSettings = async (enabled: boolean): Promise<TeamChatSettings> => {
    const response = await api.put<ApiPayload<TeamChatSettings>>(`${BASE}/settings`, {
        cross_branch_enabled: enabled
    })
    return response.data.payload
}
