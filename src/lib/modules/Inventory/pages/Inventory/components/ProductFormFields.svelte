<script lang="ts">
    import { Plus } from '@lucide/svelte'
    import { fromStore } from 'svelte/store'
    import FormField from '$lib/components/FormField.svelte'
    import ImageDropzone from '$lib/components/ImageDropzone.svelte'
    import MoneyInput from '$lib/components/MoneyInput.svelte'
    import { formatNumber, parseDecimal } from '$lib/utils/numbers'
    import type { ProductFormData } from '../schemas/product.schema'
    import { usePackagings } from '../hooks/useCatalogs'
    import type { useProductImage } from '../hooks/useProductImage.svelte'
    import { toMinimalStock } from '../utils/baseStock'
    import CategoryField from './CategoryField.svelte'
    import PackagingField from './PackagingField.svelte'
    import PriceRow from './PriceRow.svelte'
    import PriceInputModeToggle, { type PriceInputMode } from './PriceInputModeToggle.svelte'
    import SwitchRow from './SwitchRow.svelte'
    import ProductVariantsField from './ProductVariantsField.svelte'
    import type { TextFormVariant } from '../utils/productVariants'

    interface Props {
        form: ProductFormData
        errors: Record<string, string>
        image: ReturnType<typeof useProductImage>
        /** Envío en curso (guardando el producto O subiendo/quitando la imagen). */
        isSubmitting: boolean
        setPackaging: (id: number | null) => void
        addPrice: () => void
        removePrice: (index: number) => void
        canAddPrice: boolean
        canRemovePrice: boolean
        /** VARIANTES (opcional: sin él la sección no existe, como siempre). */
        variantsCtl?: {
            enabled: boolean
            hasVariants: boolean
            variants: TextFormVariant[]
            unassignedStock: number
            addVariant: () => void
            removeVariant: (index: number) => void
            assignUnassigned: (index: number) => boolean
            discardUnassigned: () => void
        }
    }
    let {
        form,
        errors,
        image,
        isSubmitting,
        setPackaging,
        addPrice,
        removePrice,
        canAddPrice,
        canRemovePrice,
        variantsCtl
    }: Props = $props()

    // Cómo se definen TODOS los precios. Estado de UI: no se persiste ni viaja al
    // backend — lo guardado (sale_price/profit/margin) es idéntico en ambos modos.
    // Cambiar de modo NO recalcula nada, solo cambia qué campo se escribe.
    let pricingMode = $state<PriceInputMode>('price')

    const pricesError = $derived(errors['prices'])

    // El "Stock disponible" se digita en unidad de empaque (paquetes). Cuando el
    // empaque agrupa (value>1) mostramos la equivalencia en unidad mínima real.
    const packagings = fromStore(usePackagings())
    const stockPackagingValue = $derived(
        (packagings.current.data ?? []).find((p) => p.id === form.packaging_id)?.value ?? 1
    )
    const stockMinimalEquiv = $derived(
        stockPackagingValue > 1
            ? toMinimalStock(parseDecimal(form.stock || '0'), stockPackagingValue)
            : null
    )
</script>

<div class="flex flex-col gap-4">
    <FormField
        bind:value={form.name}
        label="Nombre del producto"
        placeholder="Nombre del producto"
        error={errors['name']}
        maxlength={150}
    />

    <div class="flex gap-3">
        <div class="flex-1">
            <FormField
                bind:value={form.sku_code}
                label="SKU"
                placeholder="Código SKU"
                error={errors['sku_code']}
                autocapitalize="characters"
                maxlength={50}
            />
        </div>
        <div class="flex-1">
            <FormField
                bind:value={form.bar_code}
                label="Código de barras"
                placeholder="Código"
                error={errors['bar_code']}
                autocapitalize="characters"
                maxlength={50}
            />
        </div>
    </div>

    <FormField
        bind:value={form.description}
        label="Descripción"
        placeholder="Descripción del producto"
        error={errors['description']}
        maxlength={500}
        multiline
    />

    {#if image.isEnabled}
        <ImageDropzone
            currentUrl={image.previewUrl}
            pendingFile={image.pendingFile}
            hasStoredImage={image.hasStoredImage}
            settings={image.settings}
            isUploading={image.isUploading}
            disabled={isSubmitting}
            onSelect={image.selectImage}
            onRemove={image.removeImage}
        />
    {/if}

    <CategoryField value={form.category_id} onSelect={(id) => (form.category_id = id)} />
    <PackagingField value={form.packaging_id} onSelect={setPackaging} />

    <div class="flex gap-3">
        <div class="flex-1">
            {#if variantsCtl?.hasVariants}
                <!-- Con variantes el total es la suma: no se edita a mano. -->
                <p class="mb-1.5 ml-0.5 text-[13px] font-semibold text-foreground/70">Stock disponible</p>
                <div
                    class="flex h-12 items-center rounded-xl border border-border bg-secondary/40 px-3 text-base tabular-nums text-foreground"
                    aria-label="Stock disponible (suma de las variantes)"
                >
                    {formatNumber(parseDecimal(form.stock || '0'))}
                </div>
                <p class="ml-0.5 mt-1 text-[11px] text-muted-foreground">Suma de las variantes</p>
            {:else}
                <FormField
                    bind:value={form.stock}
                    label="Stock disponible"
                    placeholder="0"
                    error={errors['stock']}
                    inputmode="decimal"
                />
            {/if}
            {#if !errors['stock'] && stockMinimalEquiv !== null}
                <p class="ml-0.5 mt-1 text-[11px] text-muted-foreground">
                    ≈ {formatNumber(stockMinimalEquiv)} en unidad mínima
                </p>
            {/if}
        </div>
        <div class="flex-1">
            <MoneyInput
                label="Costo unitario"
                value={form.cost}
                onValueChange={(v) => (form.cost = v ?? 0)}
                prefix="$ "
                error={errors['cost']}
            />
        </div>
    </div>

    {#if variantsCtl?.enabled}
        <ProductVariantsField
            variants={variantsCtl.variants}
            unassignedStock={variantsCtl.unassignedStock}
            addVariant={variantsCtl.addVariant}
            removeVariant={variantsCtl.removeVariant}
            assignUnassigned={variantsCtl.assignUnassigned}
            discardUnassigned={variantsCtl.discardUnassigned}
        />
    {/if}

    <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between">
            <span class="ml-0.5 text-[13px] font-semibold text-foreground/70">Precios de venta</span>
            <PriceInputModeToggle mode={pricingMode} onChange={(m) => (pricingMode = m)} />
            {#if canAddPrice}
                <button
                    type="button"
                    onclick={addPrice}
                    class="flex items-center gap-1 rounded-full px-3 py-1.5 transition-opacity active:opacity-80"
                    style="background-color: hsla(217, 91%, 50%, 0.12)"
                >
                    <Plus size={14} color="hsl(217, 91%, 50%)" strokeWidth={2.5} />
                    <span class="text-xs font-semibold text-primary">Agregar</span>
                </button>
            {/if}
        </div>
        {#if pricesError}
            <p class="ml-0.5 text-xs text-destructive">{pricesError}</p>
        {/if}
        {#each form.prices as price, index (index)}
            <PriceRow
                mode={pricingMode}
                {price}
                {index}
                cost={form.cost}
                canRemove={canRemovePrice}
                onRemove={() => removePrice(index)}
                error={errors[`prices.${index}.sale_price`]}
            />
        {/each}
    </div>

    <SwitchRow
        label="Disponible para venta"
        description="Visible en el punto de venta"
        value={form.show_in_pos}
        onValueChange={(v) => (form.show_in_pos = v)}
    />
    <SwitchRow
        label="Disponible para compra"
        description="Se puede comprar a proveedores"
        value={form.is_purchasable}
        onValueChange={(v) => {
            form.is_purchasable = v
            if (v) form.show_in_pos = false
        }}
    />
</div>
