<script lang="ts">
    import { untrack } from 'svelte'
    import { fromStore } from 'svelte/store'
    import { createQuery } from '@tanstack/svelte-query'
    import { Eye, Loader2, X } from '@lucide/svelte'
    import { portal } from '$lib/actions/portal'
    import { getSharedDocument } from '$lib/api/requests/teamChat'
    import { ticketViewer } from '$lib/components/TicketViewer/store.svelte'
    import { purchaseViewer } from '$lib/components/PurchaseViewer/store.svelte'
    import TicketReceipt from '$lib/components/TicketViewer/components/TicketReceipt.svelte'
    import FinancialSummary from '$lib/components/TicketViewer/components/FinancialSummary.svelte'
    import TicketPayments from '$lib/components/TicketViewer/components/TicketPayments.svelte'
    import TicketCreditCard from '$lib/components/TicketViewer/components/TicketCreditCard.svelte'
    import TicketNoteCard from '$lib/components/TicketViewer/components/TicketNoteCard.svelte'
    import PurchaseReceipt from '$lib/components/PurchaseViewer/components/PurchaseReceipt.svelte'
    import PurchaseFinancialSummary from '$lib/components/PurchaseViewer/components/PurchaseFinancialSummary.svelte'
    import PurchasePaymentsHistory from '$lib/components/PurchaseViewer/components/PurchasePaymentsHistory.svelte'
    import { usePermissions } from '$lib/hooks/usePermissions.svelte'
    import { DOCUMENT_KINDS } from '../utils/documents'
    import type { CompanyProfile } from '$lib/api/requests/authentication/types'

    /**
     * La factura compartida. Lo propio se abre con el MISMO visor del sistema
     * (él decide, según el rol, qué se puede hacer); lo de otra sucursal, solo
     * para mirarlo.
     */
    let { messageId, onClose }: { messageId: number; onClose: () => void } = $props()

    const id = untrack(() => messageId)
    const detail = fromStore(
        createQuery({
            queryKey: ['team-shared-document', id],
            queryFn: () => getSharedDocument(id),
            retry: false,
            gcTime: 0
        })
    )
    const permissions = usePermissions()
    const data = $derived(detail.current.data)
    // Los recibos solo leen los datos de membrete, que es lo que llega aquí.
    const company = $derived((data?.company ?? null) as CompanyProfile | null)
    const managed = $derived(Boolean(data?.can_manage && (data.sale || data.purchase)))

    $effect(() => {
        const found = data
        if (!found?.can_manage) return
        if (found.sale) {
            ticketViewer.open(found.sale.id)
            onClose()
        } else if (found.purchase) {
            purchaseViewer.open(found.purchase.id)
            onClose()
        }
    })
</script>

{#if !managed}
    <div
        use:portal
        class="fixed inset-0 z-50 flex flex-col justify-end"
        role="dialog"
        aria-modal="true"
        aria-label="Factura compartida"
    >
        <button
            type="button"
            aria-label="Cerrar"
            class="absolute inset-0 bg-black/40"
            onclick={onClose}
        ></button>
        <div
            class="relative flex h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-background motion-safe:animate-slide-up"
        >
            <header
                class="flex shrink-0 items-center gap-3 border-b border-border bg-card px-4 py-3"
            >
                {#if data}
                    {@const meta = DOCUMENT_KINDS[data.kind]}
                    {@const Icon = meta.icon}
                    <span
                        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl {meta.tone}"
                    >
                        <Icon size={19} />
                    </span>
                    <div class="min-w-0 flex-1">
                        <h2 class="truncate text-[16px] font-bold">
                            {meta.label}
                            {data.purchase?.purchase_number ??
                                data.sale?.saleNumber ??
                                data.sale?.ticketNumber}
                        </h2>
                        <p class="truncate text-[12px] text-muted-foreground">
                            {data.purchase?.supplier_name ?? data.sale?.customerName}{data.company
                                ? ` · ${data.company.name}`
                                : ''}{data.has_notes ? ' · incluye notas crédito/débito' : ''}
                        </p>
                    </div>
                    <span
                        class="flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground"
                    >
                        <Eye size={13} />
                        Solo lectura
                    </span>
                {:else}
                    <span class="flex-1"></span>
                {/if}
                <button
                    type="button"
                    aria-label="Cerrar factura"
                    onclick={onClose}
                    class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border"
                >
                    <X size={17} />
                </button>
            </header>

            <div
                class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
                style="padding-bottom:max(env(safe-area-inset-bottom), 16px)"
            >
                {#if !data}
                    {#if detail.current.isError}
                        <p role="alert" class="py-14 text-center text-[13px] text-muted-foreground">
                            No se pudo abrir la factura. Puede que ya no esté disponible.
                        </p>
                    {:else}
                        <div class="flex justify-center py-14">
                            <Loader2
                                aria-label="Cargando factura"
                                size={20}
                                class="animate-spin text-muted-foreground"
                            />
                        </div>
                    {/if}
                {:else}
                    <div class="mx-auto flex max-w-xl flex-col gap-3.5">
                        {#if data.company}
                            <p
                                class="rounded-xl bg-muted/60 px-3 py-2 text-[12px] text-muted-foreground"
                            >
                                Factura de {data.company.name}, abierta para consulta. Para cobrar,
                                editar o anular, ábrela desde esa sucursal con un usuario que tenga
                                acceso.
                            </p>
                        {/if}
                        {#if data.purchase}
                            <div class="overflow-hidden rounded-2xl ring-1 ring-border">
                                <PurchaseReceipt purchase={data.purchase} {company} />
                            </div>
                            <PurchaseFinancialSummary purchase={data.purchase} />
                            <PurchasePaymentsHistory purchase={data.purchase} />
                        {:else if data.sale}
                            <div class="overflow-hidden rounded-2xl ring-1 ring-border">
                                <TicketReceipt sale={data.sale} {company} />
                            </div>
                            <FinancialSummary
                                sale={data.sale}
                                canViewProfit={permissions.canViewProfit}
                            />
                            <TicketPayments sale={data.sale} />
                            {#if data.sale.credit}<TicketCreditCard
                                    credit={data.sale.credit}
                                />{/if}
                            {#if data.sale.notes}<TicketNoteCard note={data.sale.notes} />{/if}
                        {/if}
                    </div>
                {/if}
            </div>
        </div>
    </div>
{/if}
