/** Estado de Chats: equipo, conversación abierta (`?user=<id>`), envío y lectura. */
import { dismissNotifications, teamChatTag } from '$lib/push/dismiss'
import { untrack } from 'svelte'
import { fromStore, toStore } from 'svelte/store'
import { page } from '$app/state'
import { createQuery, useQueryClient } from '@tanstack/svelte-query'
import {
    deleteTeamMessage,
    getTeamContacts,
    getTeamMessages,
    markTeamChatRead,
    sendTeamMessage
} from '$lib/api/requests/teamChat'
import type {
    TeamContact,
    TeamMessagesPage,
    TeamSharedDocument
} from '$lib/api/requests/teamChat/types'
import { subscribeRealtime } from '$lib/realtime/bus'
import { randomUUID } from '$lib/utils/uuid'
import type { OutgoingMessage } from '../utils/teamChat'
import { fileKind } from '../utils/attachments'
import {
    applyTeamChatEvent,
    hasGap,
    markDeleted,
    mergeLatest,
    prependOlder,
    trimToLatest
} from '../utils/history'
import { TEAM_CHAT_EVENT, TEAM_CHAT_KEYS } from './keys'

/** Respaldo por si se pierde un aviso en vivo. */
const REFRESH_MS = 45_000

export const idFrom = (raw: string | null): number | null => {
    const id = Number(raw)
    return Number.isSafeInteger(id) && id > 0 ? id : null
}

/** A la vista de verdad: pestaña visible y ventana al frente. */
export const isWatching = (): boolean =>
    document.visibilityState !== 'hidden' && document.hasFocus()

/** Corre `mark` ahora y cada vez que la persona vuelve a la app. */
export const whenWatching = (mark: () => void): (() => void) => {
    mark()
    window.addEventListener('focus', mark)
    document.addEventListener('visibilitychange', mark)
    return () => {
        window.removeEventListener('focus', mark)
        document.removeEventListener('visibilitychange', mark)
    }
}

/** Debe llamarse durante la inicialización de un componente. */
export const useTeamChatView = () => {
    const queryClient = useQueryClient()
    const selectedId = $derived(idFrom(page.url.searchParams.get('user')))

    const contacts = fromStore(
        createQuery({
            queryKey: TEAM_CHAT_KEYS.contacts,
            queryFn: getTeamContacts,
            refetchInterval: REFRESH_MS,
            refetchOnWindowFocus: true
        })
    )
    const selected = $derived<TeamContact | null>(
        contacts.current.data?.find((c) => c.user_id === selectedId) ?? null
    )

    // Cada aviso o refresco pide SOLO lo reciente; lo antiguo ya cargado se queda.
    const fetchMessages = async (userId: number): Promise<TeamMessagesPage> => {
        const key = TEAM_CHAT_KEYS.messages(userId)
        const latest = await getTeamMessages(userId, null)
        let recent = latest
        // Llegaron más de un tramo de golpe: se completa el hueco.
        while (hasGap(queryClient.getQueryData<TeamMessagesPage>(key), recent)) {
            const older = await getTeamMessages(userId, recent.messages[0].id)
            if (older.messages.length === 0) break
            recent = prependOlder(recent, older)
        }
        // Se lee al final: mientras tanto pudo cargarse un tramo anterior.
        return mergeLatest(queryClient.getQueryData<TeamMessagesPage>(key), recent)
    }
    const thread = fromStore(
        createQuery(
            toStore(() => {
                const userId = selectedId
                return {
                    queryKey: TEAM_CHAT_KEYS.messages(userId ?? 0),
                    queryFn: () => fetchMessages(userId as number),
                    enabled: userId !== null,
                    refetchInterval: REFRESH_MS,
                    // Al volver de segundo plano el socket estuvo caído.
                    refetchOnWindowFocus: true
                }
            })
        )
    )
    const messages = $derived(thread.current.data?.messages ?? [])
    const receipts = $derived({
        read: thread.current.data?.peer_last_read_id ?? 0,
        delivered: thread.current.data?.peer_last_delivered_id ?? 0
    })

    // Un borrado llega en vivo: se tacha sin esperar a volver a pedir.
    $effect(() =>
        subscribeRealtime(TEAM_CHAT_EVENT, (payload) => applyTeamChatEvent(queryClient, payload))
    )

    const olderState = $state<Record<number, 'loading' | 'failed'>>({})
    const olderRequests = new Map<number, Promise<boolean>>()
    /** Trae el tramo anterior (una sola petición a la vez). `false` si falló. */
    const loadOlder = (): Promise<boolean> => {
        const userId = selectedId
        if (userId === null) return Promise.resolve(false)
        const running = olderRequests.get(userId)
        if (running) return running
        const key = TEAM_CHAT_KEYS.messages(userId)
        const cached = queryClient.getQueryData<TeamMessagesPage>(key)
        if (!cached?.has_more || cached.messages.length === 0) return Promise.resolve(false)

        olderState[userId] = 'loading'
        const request = getTeamMessages(userId, cached.messages[0].id)
            .then((older) => {
                // Si ya salió del chat, no se vuelve a inflar lo guardado.
                if (selectedId === userId) {
                    queryClient.setQueryData<TeamMessagesPage>(
                        key,
                        (current) => current && prependOlder(current, older)
                    )
                }
                delete olderState[userId]
                return true
            })
            .catch(() => {
                olderState[userId] = 'failed'
                return false
            })
            .finally(() => olderRequests.delete(userId))
        olderRequests.set(userId, request)
        return request
    }

    // Al salir de un chat se sueltan los tramos viejos: vuelve con los últimos 50.
    $effect(() => {
        const userId = selectedId
        if (userId === null) return
        return () => {
            queryClient.setQueryData<TeamMessagesPage>(
                TEAM_CHAT_KEYS.messages(userId),
                (data) => data && trimToLatest(data)
            )
        }
    })

    // Saltar a un resultado de búsqueda: carga hacia atrás hasta tenerlo.
    let focus = $state<{ user_id: number; id: number; nonce: number } | null>(null)
    const jumpTo = async (messageId: number): Promise<void> => {
        const userId = selectedId
        if (userId === null) return
        const loaded = () =>
            queryClient.getQueryData<TeamMessagesPage>(TEAM_CHAT_KEYS.messages(userId))
        while (
            !loaded()?.messages.some((m) => m.id === messageId) &&
            loaded()?.has_more &&
            selectedId === userId
        ) {
            if (!(await loadOlder())) return
        }
        focus = { user_id: userId, id: messageId, nonce: (focus?.nonce ?? 0) + 1 }
    }

    // Envío optimista: la burbuja aparece ya; si falla, se puede reintentar.
    let outgoing = $state.raw<OutgoingMessage[]>([])
    // Vistas previas locales: viven lo que la pantalla.
    const previews = new Map<string, string>()
    $effect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)))
    // En fila: los archivos llegan en el orden en que se eligieron.
    let queue = Promise.resolve()
    const deliver = async (message: OutgoingMessage): Promise<void> => {
        const same = (m: OutgoingMessage) => m.client_message_id === message.client_message_id
        try {
            const payload = {
                body: message.body,
                client_message_id: message.client_message_id,
                ...(message.thread_root_id && {
                    thread_root_id: message.thread_root_id
                }),
                ...(message.document && {
                    document: { kind: message.document.kind, id: message.document.id }
                })
            }
            if (message.file) {
                await sendTeamMessage(message.user_id, payload, message.file)
            } else {
                await sendTeamMessage(message.user_id, payload)
            }
            await queryClient.invalidateQueries({ queryKey: TEAM_CHAT_KEYS.all })
            outgoing = outgoing.filter((m) => !same(m))
        } catch {
            outgoing = outgoing.map((m) => (same(m) ? { ...m, status: 'error' } : m))
        }
    }
    const enqueue = (added: OutgoingMessage[]): void => {
        for (const message of added) queue = queue.then(() => deliver(message))
    }
    const push = (added: OutgoingMessage[]): void => {
        outgoing = [...outgoing, ...added]
        enqueue(added)
    }
    const send = (body: string, files: File[] = [], threadRootId?: number): void => {
        const userId = selectedId
        if (userId === null) return
        // Un mensaje por archivo; el texto acompaña al primero.
        const parts: (File | undefined)[] = files.length > 0 ? files : [undefined]
        push(
            parts.map((file, index): OutgoingMessage => {
                const client_message_id = randomUUID()
                let preview_url: string | undefined
                if (file && fileKind(file.name) === 'image') {
                    preview_url = URL.createObjectURL(file)
                    previews.set(client_message_id, preview_url)
                }
                return {
                    client_message_id,
                    user_id: userId,
                    body: index === 0 ? body : '',
                    file,
                    preview_url,
                    thread_root_id: threadRootId,
                    status: 'sending',
                    created_at: new Date().toISOString()
                }
            })
        )
    }
    /** Un mensaje por factura, en el orden en que se eligieron. */
    const shareDocuments = (documents: TeamSharedDocument[], threadRootId?: number): void => {
        const userId = selectedId
        if (userId === null) return
        push(
            documents.map(
                (document): OutgoingMessage => ({
                    client_message_id: randomUUID(),
                    user_id: userId,
                    body: '',
                    document,
                    thread_root_id: threadRootId,
                    status: 'sending',
                    created_at: new Date().toISOString()
                })
            )
        )
    }
    const retry = (clientMessageId: string): void => {
        const message = outgoing.find((m) => m.client_message_id === clientMessageId)
        if (!message) return
        const again: OutgoingMessage = { ...message, status: 'sending' }
        outgoing = outgoing.map((m) => (m === message ? again : m))
        enqueue([again])
    }
    const remove = async (messageId: number): Promise<void> => {
        const userId = selectedId
        if (userId === null) return
        await deleteTeamMessage(userId, messageId)
        markDeleted(queryClient, messageId)
        await queryClient.invalidateQueries({ queryKey: TEAM_CHAT_KEYS.all })
    }

    // Leído: solo lo que ya se vio en pantalla, y con la app al frente.
    let seen = $state<{ user_id: number; id: number } | null>(null)
    const markSeen = (id: number): void => {
        if (selectedId !== null) seen = { user_id: selectedId, id }
    }
    const marked = new Map<number, number>()
    $effect(() => {
        const userId = selectedId
        const seenId = seen && seen.user_id === userId ? seen.id : 0
        if (userId === null || seenId === 0) return
        return untrack(() =>
            whenWatching(() => {
                if (!isWatching() || (marked.get(userId) ?? 0) >= seenId) return
                marked.set(userId, seenId)
                void dismissNotifications(teamChatTag(userId))
                markTeamChatRead(userId, seenId)
                    .then(() => queryClient.invalidateQueries({ queryKey: TEAM_CHAT_KEYS.all }))
                    .catch(() => marked.delete(userId))
            })
        )
    })

    return {
        get contacts() {
            return contacts.current
        },
        get selectedId() {
            return selectedId
        },
        get selected() {
            return selected
        },
        get thread() {
            return thread.current
        },
        get older() {
            return {
                has_more: Boolean(thread.current.data?.has_more),
                loading: selectedId !== null && olderState[selectedId] === 'loading',
                failed: selectedId !== null && olderState[selectedId] === 'failed'
            }
        },
        get messages() {
            return messages
        },
        get receipts() {
            return receipts
        },
        get outgoing() {
            return outgoing
        },
        get focus() {
            return focus && focus.user_id === selectedId ? focus : null
        },
        previews,
        loadOlder,
        send,
        shareDocuments,
        retry,
        remove,
        markSeen,
        jumpTo
    }
}
