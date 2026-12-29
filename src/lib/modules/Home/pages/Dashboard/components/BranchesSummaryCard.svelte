<script lang="ts">
    import { formatCurrency, formatNumber } from '$lib/utils/numbers'
    import { getErrorMessage } from '$lib/utils/errors'
    import { useBranchesSummary } from '$lib/hooks/useBranchesSummary'
    import type { BranchSummaryRow } from '$lib/api/requests/dashboard'
    import DashCard from './ui/DashCard.svelte'
    import { TONE_TEXT, type MetricTone } from './ui/tones'
    import CardStatus from './ui/CardStatus.svelte'
    import DayFilter from './ui/DayFilter.svelte'
    import type { DaySelection } from '../utils/dayFilter'

    let selected = $state<DaySelection>(null)
    const query = useBranchesSummary(() => selected)
    const title = $derived(selected === null ? 'Sucursales hoy' : 'Sucursales')
    const data = $derived($query.data)

    type Row = Pick<BranchSummaryRow, 'name' | 'sales' | 'profit' | 'margin' | 'expenses' | 'total'> & {
        tag: 'Principal' | 'Sucursal' | null
    }

    const toRow = (r: BranchSummaryRow): Row => ({
        name: r.name,
        sales: r.sales,
        profit: r.profit,
        margin: r.margin,
        expenses: r.expenses,
        total: r.total,
        tag: r.isBranch ? 'Sucursal' : 'Principal'
    })
</script>

<!-- Montos sin "…": si no caben bajan de línea; el margen va en su propia línea. -->
{#snippet metric(label: string, value: number, tone: MetricTone, hint?: string)}
    <div class="min-w-0">
        <dt class="text-[11.5px] text-muted-foreground">{label}</dt>
        <dd class="mt-0.5 text-[13px] font-medium tabular-nums [overflow-wrap:anywhere] {TONE_TEXT[tone]}">
            {formatCurrency(value)}
        </dd>
        {#if hint}<dd class="text-[11px] tabular-nums text-muted-foreground">{hint}</dd>{/if}
    </div>
{/snippet}

{#snippet branch(row: Row, isTotal: boolean)}
    <div class="py-3 {isTotal ? '-mx-3 rounded-2xl bg-muted/70 px-3' : ''}">
        <div class="flex items-baseline justify-between gap-3">
            <p class="flex min-w-0 items-baseline gap-2">
                <span class="truncate text-[14px] text-foreground {isTotal ? 'font-semibold' : 'font-medium'}">
                    {row.name}
                </span>
                {#if row.tag}
                    <span
                        class="shrink-0 rounded-full px-1.5 py-px text-[10.5px] font-medium {row.tag === 'Sucursal'
                            ? 'bg-muted text-muted-foreground'
                            : 'bg-primary/10 text-primary'}"
                    >
                        {row.tag}
                    </span>
                {/if}
            </p>
            <span
                class="shrink-0 font-semibold tabular-nums tracking-[-0.01em] {isTotal
                    ? 'text-[16px]'
                    : 'text-[14px]'} {row.total >= 0 ? 'text-success' : 'text-destructive'}"
            >
                {formatCurrency(row.total)}
            </span>
        </div>
        <dl class="mt-2 grid grid-cols-3 gap-3">
            {@render metric('Ventas', row.sales, 'neutral')}
            {@render metric('Ganancia', row.profit, row.profit < 0 ? 'liability' : 'asset', `${formatNumber(row.margin, 1)}%`)}
            {@render metric('Gastos', row.expenses, 'liability')}
        </dl>
    </div>
{/snippet}

{#snippet toolbar()}
    <DayFilter {selected} onChange={(next) => (selected = next)} context="sucursales" />
{/snippet}

<DashCard {title} description="Venta menos gastos de cada negocio" {toolbar}>
    {#if $query.isLoading}
        <CardStatus {title} status="loading" rows={4} />
    {:else if $query.isError || !data}
        <CardStatus
            {title}
            status="error"
            message={getErrorMessage($query.error) ?? 'No se pudo cargar el resumen por sucursal.'}
            onRetry={() => $query.refetch()}
        />
    {:else if $query.isPlaceholderData && $query.fetchStatus === 'paused'}
        <!-- Sin red no llega el día pedido: no se muestran cifras de otro. -->
        <p class="text-[13px] text-muted-foreground" role="alert">
            Sin conexión. Las cifras de esta fecha aparecerán al recuperarla.
        </p>
    {:else}
        <div
            class="transition-opacity duration-150 {$query.isPlaceholderData ? 'opacity-40' : ''}"
            aria-busy={$query.isPlaceholderData}
        >
            <div class="-mt-1 divide-y divide-border/60">
                {#each data.rows as row (row.companyId)}
                    {@render branch(toRow(row), false)}
                {/each}
            </div>
            <div class="mt-2">
                {@render branch({ ...data.totals, name: 'Total', tag: null }, true)}
            </div>
        </div>
    {/if}
</DashCard>
