<script lang="ts">
    import { fromStore, toStore } from 'svelte/store'
    import { createQuery } from '@tanstack/svelte-query'
    import { Loader2, Search, X } from '@lucide/svelte'
    import { searchTeamMessages } from '$lib/api/requests/teamChat'
    import type { TeamMessage } from '$lib/api/requests/teamChat/types'
    import { TEAM_SEARCH_MAX_LENGTH } from '../constants'
    import { TEAM_CHAT_KEYS } from '../hooks/keys'
    import { searchTerm, snippetParts } from '../utils/search'
    import { DOCUMENT_KINDS } from '../utils/documents'
    import { listTimeLabel } from '../utils/dates'

    const DEBOUNCE_MS = 220

    // Buscar dentro de la conversación abierta.
    interface Props {
        peerId: number
        peerName: string
        onPick: (messageId: number, threadRootId: number | null) => void
        onClose: () => void
    }
    let { peerId, peerName, onPick, onClose }: Props = $props()

    let text = $state('')
    let term = $state<string | null>(null)
    let field = $state<HTMLInputElement>()
    $effect(() => field?.focus())
    $effect(() => {
        const next = searchTerm(text)
        const timer = setTimeout(() => (term = next), next ? DEBOUNCE_MS : 0)
        return () => clearTimeout(timer)
    })

    const results = fromStore(
        createQuery(
            toStore(() => {
                const q = term
                return {
                    queryKey: TEAM_CHAT_KEYS.search(peerId, q ?? ''),
                    queryFn: () => searchTeamMessages(peerId, q as string),
                    enabled: q !== null
                }
            })
        )
    )

    const partsOf = (message: TeamMessage, needle: string) => {
        const name =
            message.attachment?.name ??
            (message.document &&
                `${DOCUMENT_KINDS[message.document.kind].label} ${message.document.number} · ${message.document.party_name}`)
        const body = snippetParts(message.body || name || '', needle)
        return body.some((part) => part.match) || !name ? body : snippetParts(name, needle)
    }
</script>

<div role="search" class="flex max-h-[60%] shrink-0 flex-col border-b border-border bg-card">
    <div class="flex shrink-0 items-center gap-2 px-3 py-2">
        <label class="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl bg-muted px-3">
            <Search size={15} class="shrink-0 text-muted-foreground" />
            <input
                bind:this={field}
                bind:value={text}
                maxlength={TEAM_SEARCH_MAX_LENGTH}
                placeholder="Buscar en esta conversación"
                aria-label="Texto a buscar"
                class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
            />
            {#if results.current.isFetching}
                <Loader2
                    aria-label="Buscando"
                    size={15}
                    class="animate-spin text-muted-foreground"
                />
            {/if}
        </label>
        <button
            type="button"
            onclick={onClose}
            aria-label="Cerrar búsqueda"
            class="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
        >
            <X size={18} />
        </button>
    </div>

    {#if term !== null}
        <div class="min-h-0 overflow-y-auto border-t border-border/60 px-2 py-1.5">
            {#if results.current.isError}
                <p role="alert" class="px-3 py-4 text-center text-[13px] text-muted-foreground">
                    No se pudo buscar.
                    <button
                        type="button"
                        onclick={() => results.current.refetch()}
                        class="font-semibold text-primary"
                    >
                        Reintentar
                    </button>
                </p>
            {:else if results.current.data?.messages.length === 0}
                <p class="px-3 py-4 text-center text-[13px] text-muted-foreground">
                    Sin resultados para "{term}".
                </p>
            {:else}
                <ul>
                    {#each results.current.data?.messages ?? [] as message (message.id)}
                        <li>
                            <button
                                type="button"
                                onclick={() => onPick(message.id, message.thread_root_id ?? null)}
                                class="block w-full rounded-lg px-3 py-2 text-left active:bg-muted"
                            >
                                <span class="flex items-baseline justify-between gap-3 text-[12px]">
                                    <span class="truncate font-semibold">
                                        {message.sender_user_id === peerId ? peerName : 'Tú'}
                                        {#if message.thread_root_id}
                                            <span class="ml-1.5 font-medium text-primary"
                                                >en un hilo</span
                                            >
                                        {/if}
                                    </span>
                                    <span class="shrink-0 tabular-nums text-muted-foreground">
                                        {listTimeLabel(message.created_at)}
                                    </span>
                                </span>
                                <span
                                    class="line-clamp-2 break-words text-[13px] text-muted-foreground"
                                >
                                    {#each partsOf(message, term) as part, index (index)}{#if part.match}<mark
                                                class="rounded-[3px] bg-primary/15 font-semibold text-foreground"
                                                >{part.text}</mark
                                            >{:else}<span>{part.text}</span>{/if}{/each}
                                </span>
                            </button>
                        </li>
                    {/each}
                </ul>
            {/if}
            {#if results.current.data?.has_more}
                <p class="py-2 text-center text-[11px] text-muted-foreground">
                    Se muestran las más recientes. Escribe algo más preciso.
                </p>
            {/if}
        </div>
    {/if}
</div>
