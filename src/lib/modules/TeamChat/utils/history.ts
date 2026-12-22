// El historial cargado de una conversación: un solo tramo que crece por los dos
// lados (lo reciente llega solo; lo antiguo, al subir).

import type { InfiniteData, QueryClient } from '@tanstack/svelte-query'
import type {
    TeamMessage,
    TeamMessagesPage,
    TeamThreadDetail
} from '$lib/api/requests/teamChat/types'
import { TEAM_CHAT_KEYS } from '../hooks/keys'
import { TEAM_MESSAGES_PAGE_SIZE } from '../constants'

/**
 * Suma lo recién pedido (`latest`, los últimos mensajes) a lo que ya estaba.
 * Desde su primer id manda el servidor; lo anterior se conserva.
 */
export const mergeLatest = (
    cached: TeamMessagesPage | undefined,
    latest: TeamMessagesPage
): TeamMessagesPage => {
    if (!cached || latest.messages.length === 0) return latest
    const older = cached.messages.filter((m) => m.id < latest.messages[0].id)
    if (older.length === 0) return latest
    return {
        ...latest,
        messages: [...older, ...latest.messages],
        has_more: cached.has_more
    }
}

/** Antepone un tramo anterior. */
export const prependOlder = (
    cached: TeamMessagesPage,
    page: TeamMessagesPage
): TeamMessagesPage => {
    const oldest = cached.messages[0]?.id ?? Number.MAX_SAFE_INTEGER
    return {
        ...cached,
        messages: [...page.messages.filter((m) => m.id < oldest), ...cached.messages],
        has_more: page.has_more
    }
}

/** ¿Entre lo cargado y lo recién pedido quedaron mensajes sin traer? */
export const hasGap = (cached: TeamMessagesPage | undefined, latest: TeamMessagesPage): boolean => {
    const newest = cached?.messages[cached.messages.length - 1]?.id
    return newest !== undefined && latest.has_more && latest.messages[0].id > newest
}

/** Se queda con el último tramo, para volver a abrir el chat ligero. */
export const trimToLatest = (data: TeamMessagesPage): TeamMessagesPage =>
    data.messages.length <= TEAM_MESSAGES_PAGE_SIZE
        ? data
        : {
              ...data,
              messages: data.messages.slice(-TEAM_MESSAGES_PAGE_SIZE),
              has_more: true
          }

const erased = (m: TeamMessage): TeamMessage => ({
    ...m,
    body: '',
    deleted: true,
    attachment: null,
    document: null
})

/** Tacha un mensaje en lo cargado, sin volver a pedirlo. */
export const markDeleted = (queryClient: QueryClient, messageId: number): void => {
    queryClient.setQueriesData<TeamMessagesPage | InfiniteData<unknown>>(
        { queryKey: [...TEAM_CHAT_KEYS.all, 'messages'] },
        (data) => {
            if (!data || !('messages' in data)) return data
            if (!data.messages.some((m) => m.id === messageId)) return data
            return {
                ...data,
                messages: data.messages.map((m) => (m.id === messageId ? erased(m) : m))
            }
        }
    )
    const blank = (m: TeamMessage): TeamMessage => (m.id === messageId ? erased(m) : m)
    queryClient.setQueriesData<TeamThreadDetail>(
        { queryKey: [...TEAM_CHAT_KEYS.all, 'thread'] },
        (data) =>
            data && {
                ...data,
                root: blank(data.root),
                replies: data.replies.map(blank)
            }
    )
}

/** Aviso en vivo: si es un borrado, se aplica de una vez. */
export const applyTeamChatEvent = (queryClient: QueryClient, payload: unknown): void => {
    const event = payload as { reason?: unknown; message_id?: unknown } | null
    if (event?.reason === 'deleted' && typeof event.message_id === 'number') {
        markDeleted(queryClient, event.message_id)
    }
}
