import { createQuery, keepPreviousData } from '@tanstack/svelte-query'
import { toStore } from 'svelte/store'
import { getTodaySummary } from '$lib/api/requests/dashboard'

export const TODAY_QUERY_KEY = ['dashboard', 'today'] as const

/** `getDate` devuelve `null` para hoy o `YYYY-MM-DD` para un día pasado. */
export const useTodaySummary = (getDate: () => string | null = () => null) =>
    createQuery(
        toStore(() => {
            const date = getDate()
            return {
                queryKey: [...TODAY_QUERY_KEY, date ?? 'today'],
                queryFn: () => getTodaySummary(date ?? undefined),
                // Al cambiar de día se conserva la cifra anterior (atenuada).
                placeholderData: keepPreviousData,
                // Solo se sondea el día en curso, y nunca tras un error (4xx en bucle).
                refetchInterval: (query: { state: { status: string } }) =>
                    date !== null || query.state.status === 'error' ? (false as const) : 60_000
            }
        })
    )
