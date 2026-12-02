<script lang="ts">
    import { Layers, Plus, Trash2, TriangleAlert } from '@lucide/svelte'
    import { formatNumber } from '$lib/utils/numbers'
    import type { TextFormVariant } from '../utils/productVariants'

    // Sección «Variantes» del producto base (espejo de placepos
    // `ProductVariantsSection`). Solo se monta con la feature activa.
    interface Props {
        variants: TextFormVariant[]
        unassignedStock: number
        addVariant: () => void
        removeVariant: (index: number) => void
        assignUnassigned: (index: number) => boolean
        discardUnassigned: () => void
    }
    let { variants, unassignedStock, addVariant, removeVariant, assignUnassigned, discardUnassigned }: Props =
        $props()

    let assignIndex = $state(0)
    let assignError = $state('')
    const hasUnassigned = $derived(unassignedStock !== 0 && variants.length > 0)

    const assign = () => {
        const ok = assignUnassigned(Math.min(assignIndex, variants.length - 1))
        assignError = ok ? '' : 'Esa variante no tiene suficientes unidades para descontar la diferencia.'
    }
</script>

<div class="rounded-2xl border border-border bg-card p-3.5" data-testid="product-variants-field">
    <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-2">
            <Layers size={16} class="shrink-0 text-primary" />
            <div class="min-w-0">
                <p class="text-sm font-semibold text-foreground">Variantes</p>
                <p class="text-[11px] text-muted-foreground">
                    {variants.length > 0
                        ? 'El stock total es la suma de las variantes.'
                        : 'Colores, tallas... cada una con su propio stock.'}
                </p>
            </div>
        </div>
        <button
            type="button"
            onclick={addVariant}
            class="flex shrink-0 items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold active:opacity-70"
        >
            <Plus size={14} /> Agregar variante
        </button>
    </div>

    {#if hasUnassigned}
        <div role="alert" class="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
            <div class="flex items-start gap-2">
                <TriangleAlert size={16} class="mt-0.5 shrink-0 text-amber-600" />
                <p class="text-xs leading-relaxed text-foreground">
                    {unassignedStock > 0
                        ? `Hay ${formatNumber(unassignedStock)} unidades que entraron sin variante (compras, ventas o ajustes sin color). Asígnalas a una variante antes de guardar.`
                        : `Las variantes suman ${formatNumber(Math.abs(unassignedStock))} unidades más que el stock real (ventas sin variante). Descuéntalas de una variante antes de guardar.`}
                </p>
            </div>
            <div class="mt-2 flex flex-wrap items-center gap-2 pl-6">
                <select
                    aria-label="Variante a la que se asigna la diferencia"
                    class="h-8 rounded-md border border-border bg-background px-2 text-xs"
                    bind:value={assignIndex}
                >
                    {#each variants as v, i (i)}
                        <option value={i}>{v.name.trim() || `Variante ${i + 1}`}</option>
                    {/each}
                </select>
                <button
                    type="button"
                    onclick={assign}
                    class="h-8 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground"
                >
                    {unassignedStock > 0 ? 'Asignar' : 'Descontar'}
                </button>
                <button type="button" onclick={discardUnassigned} class="h-8 px-2 text-xs font-semibold">
                    Usar la suma de las variantes
                </button>
            </div>
            {#if assignError}
                <p class="mt-1 pl-6 text-xs text-destructive">{assignError}</p>
            {/if}
        </div>
    {/if}

    {#if variants.length > 0}
        <div class="mt-3 flex flex-col gap-2">
            {#each variants as variant, index (index)}
                <div class="grid grid-cols-[1fr_6.5rem_2rem] items-center gap-2">
                    <input
                        aria-label={`Nombre de la variante ${index + 1}`}
                        placeholder="Ej: Verde"
                        maxlength={80}
                        bind:value={variant.name}
                        class="h-10 rounded-xl border border-border bg-card px-3 text-sm outline-none"
                    />
                    <input
                        aria-label={`Stock de la variante ${index + 1}`}
                        inputmode="decimal"
                        placeholder="0"
                        bind:value={variant.stock}
                        class="h-10 rounded-xl border border-border bg-card px-3 text-right text-sm tabular-nums outline-none"
                    />
                    <button
                        type="button"
                        aria-label={`Quitar variante ${index + 1}`}
                        onclick={() => removeVariant(index)}
                        class="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground active:opacity-70"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            {/each}
        </div>
    {/if}
</div>
