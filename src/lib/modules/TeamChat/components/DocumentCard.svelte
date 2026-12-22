<script lang="ts">
    import { ChevronRight, Loader2 } from '@lucide/svelte'
    import type { TeamSharedDocument } from '$lib/api/requests/teamChat/types'
    import { formatCurrency } from '$lib/utils/numbers'
    import { DOCUMENT_KINDS, formatDocumentDate } from '../utils/documents'

    // La factura dentro del chat: qué es y de quién arriba; cuánto y cómo va el pago abajo.
    interface Props {
        document: TeamSharedDocument
        sending: boolean
        /** Sin abridor mientras el servidor no lo ha confirmado. */
        onOpen?: () => void
    }
    let { document, sending, onOpen }: Props = $props()

    const meta = $derived(DOCUMENT_KINDS[document.kind])
    const Icon = $derived(meta.icon)
    const balance = $derived(document.balance)
    const date = $derived(formatDocumentDate(document.date))
</script>

<button
    type="button"
    onclick={onOpen}
    disabled={!onOpen}
    aria-label="Abrir {meta.label.toLowerCase()} {document.number} de {document.party_name}"
    class="block w-[336px] max-w-full overflow-hidden rounded-2xl bg-card text-left text-foreground shadow-sm ring-1 ring-border/70 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring enabled:active:scale-[0.99] {sending
        ? 'opacity-70'
        : ''}"
>
    <span class="flex items-center gap-3 px-3 py-2.5">
        <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl {meta.tint} {meta.accent}"
        >
            {#if sending}
                <Loader2 aria-label="Compartiendo" size={18} class="animate-spin" />
            {:else}
                <Icon size={18} strokeWidth={1.75} />
            {/if}
        </span>
        <span class="min-w-0 flex-1 leading-tight">
            <span
                class="flex min-w-0 items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground"
            >
                <span class="shrink-0 font-semibold {meta.accent}">{meta.label}</span>
                <span class="truncate">{document.number}</span>
                {#if date}<span class="ml-auto shrink-0 pl-1">{date}</span>{/if}
            </span>
            <span class="mt-1 block truncate text-[13px] font-semibold">
                <span class="sr-only">{meta.party}: </span>{document.party_name}
            </span>
        </span>
    </span>
    <span
        class="flex h-9 items-center justify-between gap-3 border-t border-border/60 bg-muted/30 px-3"
    >
        <span class="text-[15px] font-semibold tabular-nums tracking-tight">
            {formatCurrency(document.total)}
        </span>
        <span class="flex min-w-0 items-center gap-2">
            {#if balance !== null}
                <span
                    class="truncate rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums {balance >
                    0
                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'}"
                >
                    {balance > 0 ? `Saldo ${formatCurrency(balance)}` : 'Pagado'}
                </span>
            {/if}
            <ChevronRight size={16} class="shrink-0 text-muted-foreground/60" />
        </span>
    </span>
</button>
