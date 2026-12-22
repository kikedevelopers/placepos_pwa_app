<script lang="ts">
    import { untrack } from 'svelte'
    import { fromStore, toStore } from 'svelte/store'
    import { createInfiniteQuery } from '@tanstack/svelte-query'
    import { Check, Loader2, Search, X } from '@lucide/svelte'
    import AdaptiveSheet from '$lib/components/AdaptiveSheet.svelte'
    import { getShareableDocuments } from '$lib/api/requests/teamChat'
    import type { TeamDocumentKind, TeamSharedDocument } from '$lib/api/requests/teamChat/types'
    import { formatCurrency } from '$lib/utils/numbers'
    import { TEAM_SHARE_MAX } from '../constants'
    import { DOCUMENT_KINDS } from '../utils/documents'
    import { fullDateTimeLabel } from '../utils/dates'

    // Elegir una o varias facturas de un tipo para mandarlas al chat.
    interface Props {
        kind: TeamDocumentKind
        /** Con quién se comparte. */
        name: string
        onClose: () => void
        onShare: (documents: TeamSharedDocument[]) => void
    }
    let { kind, name, onClose, onShare }: Props = $props()

    const docKind = untrack(() => kind)
    const meta = DOCUMENT_KINDS[docKind]
    let search = $state('')
    let term = $state('')
    let picked = $state.raw<TeamSharedDocument[]>([])
    $effect(() => {
        const next = search.trim()
        const timer = setTimeout(() => (term = next), 250)
        return () => clearTimeout(timer)
    })

    const list = fromStore(
        createInfiniteQuery(
            toStore(() => {
                const q = term
                return {
                    queryKey: ['team-shareable', docKind, q],
                    queryFn: ({ pageParam }: { pageParam: number | null }) =>
                        getShareableDocuments(docKind, q, pageParam),
                    initialPageParam: null as number | null,
                    getNextPageParam: (last: Awaited<ReturnType<typeof getShareableDocuments>>) =>
                        last.has_more ? last.documents.at(-1)?.id : undefined,
                    gcTime: 0
                }
            })
        )
    )
    const documents = $derived(list.current.data?.pages.flatMap((p) => p.documents) ?? [])
    const full = $derived(picked.length >= TEAM_SHARE_MAX)

    const toggle = (document: TeamSharedDocument) => {
        if (picked.some((d) => d.id === document.id))
            picked = picked.filter((d) => d.id !== document.id)
        else if (picked.length < TEAM_SHARE_MAX) picked = [...picked, document]
    }
</script>

<AdaptiveSheet open {onClose} ariaLabel="Compartir {meta.title}">
    <div class="shrink-0 px-5 pb-3 pt-3">
        <div class="flex items-center justify-between gap-3">
            <h2 class="text-[17px] font-semibold tracking-tight">Compartir {meta.title}</h2>
            <button
                type="button"
                onclick={onClose}
                aria-label="Cancelar"
                class="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
            >
                <X size={18} />
            </button>
        </div>
        <p class="text-[12px] text-muted-foreground">
            {name} podrá ver las facturas que elijas, sin modificarlas.
        </p>
        <label class="mt-3 flex h-10 items-center gap-2 rounded-xl bg-muted px-3">
            <Search size={16} class="text-muted-foreground" />
            <input
                bind:value={search}
                maxlength="100"
                aria-label="Buscar {meta.title}"
                placeholder="Buscar por número o {meta.party.toLowerCase()}"
                class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
            />
        </label>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border px-2 py-2">
        {#if list.current.isLoading}
            <p
                class="flex items-center justify-center gap-2 py-10 text-[13px] text-muted-foreground"
            >
                <Loader2 size={16} class="animate-spin" />
                Cargando {meta.title}…
            </p>
        {:else if list.current.isError && documents.length === 0}
            <div role="alert" class="py-10 text-center text-[13px]">
                <p class="text-muted-foreground">No se pudo cargar la lista.</p>
                <button
                    type="button"
                    onclick={() => list.current.refetch()}
                    class="mt-2 font-semibold text-primary"
                >
                    Reintentar
                </button>
            </div>
        {:else if documents.length === 0}
            <p class="py-10 text-center text-[13px] text-muted-foreground">
                {term ? 'Nada coincide con la búsqueda.' : `No hay ${meta.title}.`}
            </p>
        {:else}
            {#each documents as document (document.id)}
                {@const checked = picked.some((d) => d.id === document.id)}
                <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    disabled={!checked && full}
                    onclick={() => toggle(document)}
                    class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left disabled:opacity-40 {checked
                        ? 'bg-primary/10'
                        : ''}"
                >
                    <span
                        class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full ring-1 ring-inset {checked
                            ? 'bg-primary text-primary-foreground ring-primary'
                            : 'ring-border'}"
                    >
                        {#if checked}<Check size={12} strokeWidth={3} />{/if}
                    </span>
                    <span class="min-w-0 flex-1">
                        <span class="block truncate text-[13.5px] font-semibold"
                            >{document.party_name}</span
                        >
                        <span class="block text-[11.5px] tabular-nums text-muted-foreground">
                            {document.number} · {fullDateTimeLabel(document.date)}
                        </span>
                    </span>
                    <span class="shrink-0 text-right">
                        <span class="block text-[13.5px] font-semibold tabular-nums"
                            >{formatCurrency(document.total)}</span
                        >
                        {#if document.balance !== null && document.balance > 0}
                            <span
                                class="block text-[11px] tabular-nums text-rose-700 dark:text-rose-400"
                            >
                                Saldo {formatCurrency(document.balance)}
                            </span>
                        {/if}
                    </span>
                </button>
            {/each}
            {#if list.current.hasNextPage}
                <button
                    type="button"
                    onclick={() => list.current.fetchNextPage()}
                    disabled={list.current.isFetchingNextPage}
                    class="w-full py-2.5 text-[13px] font-semibold text-primary disabled:opacity-60"
                >
                    {list.current.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
                </button>
            {/if}
        {/if}
    </div>

    <div
        class="flex shrink-0 items-center justify-between gap-3 border-t border-border px-5 pt-3"
        style="padding-bottom:max(env(safe-area-inset-bottom), 12px)"
    >
        <p class="text-[12px] tabular-nums text-muted-foreground">
            {picked.length === 0
                ? `Elige hasta ${TEAM_SHARE_MAX}`
                : `${picked.length} de ${TEAM_SHARE_MAX} elegidas`}
        </p>
        <button
            type="button"
            disabled={picked.length === 0}
            onclick={() => onShare(picked)}
            class="rounded-full bg-primary px-5 py-2.5 text-[14px] font-semibold text-primary-foreground disabled:opacity-50"
        >
            Compartir
        </button>
    </div>
</AdaptiveSheet>
