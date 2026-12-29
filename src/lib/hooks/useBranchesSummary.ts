import { createQuery, keepPreviousData } from '@tanstack/svelte-query'
import { toStore } from 'svelte/store'
import { getBranchesSummary } from '$lib/api/requests/dashboard'

export const BRANCHES_SUMMARY_QUERY_KEY = ['dashboard', 'branches-summary'] as const

/**
 * Resumen consolidado por sucursal (owner multi-sucursal). El endpoint
 * `GET /dashboard/branches-summary` es owner-only; el gating (owner + sucursales
 * habilitadas + ≥1 activa) lo hace el componente que monta el card, así que la
 * query solo corre cuando realmente se muestra.
 */
export const useBranchesSummary = (getDate: () => string | null = () => null) =>
    createQuery(
        toStore(() => {
            const date = getDate()
            return {
                queryKey: [...BRANCHES_SUMMARY_QUERY_KEY, date ?? 'today'],
                queryFn: () => getBranchesSummary(date ?? undefined),
                placeholderData: keepPreviousData,
                // Solo se sondea el día en curso, y nunca tras un error (4xx en bucle).
                refetchInterval: (query: { state: { status: string } }) =>
                    date !== null || query.state.status === 'error' ? (false as const) : 60_000
            }
        })
    )
