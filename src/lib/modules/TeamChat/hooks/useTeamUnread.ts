import { createQuery } from '@tanstack/svelte-query'
import { getTeamUnreadCount } from '$lib/api/requests/teamChat'
import { TEAM_CHAT_KEYS } from './keys'

/** Mensajes del equipo sin leer (contador del header). */
export const useTeamUnread = () =>
    createQuery({
        queryKey: TEAM_CHAT_KEYS.unreadCount,
        queryFn: getTeamUnreadCount,
        staleTime: 30_000,
        refetchInterval: 120_000,
        refetchOnWindowFocus: true,
        retry: false
    })
