import { fromStore } from 'svelte/store'
import { toast } from 'svelte-sonner'
import type { ZodError } from 'zod'
import type { Product, ProductPayload, ProductPricePayload } from '$lib/api/requests/products'
import { getErrorMessage } from '$lib/utils/errors'
import { parseDecimal } from '$lib/utils/numbers'
import { productSchema, type ProductFormData } from '../schemas/product.schema'
import { toPackageStock, toMinimalStock, repackageStock } from '../utils/baseStock'
import { usePackagings } from './useCatalogs'
import { useProductImage } from './useProductImage.svelte'
import { useProductMutations } from './useProductMutations'
import {
    assignToVariant,
    buildVariantsSubmission,
    computeUnassignedStock,
    repackageVariants,
    sumTextVariants,
    toTextFormVariants,
    type TextFormVariant
} from '../utils/productVariants'
import { isProductVariantsOn, useProductVariantsSetting } from '$lib/hooks/useProductVariantsEnabled'

const MAX_PRICES = 4
const round2 = (n: number): number => Math.round(n * 100) / 100
const roundTo4 = (n: number): number => Math.round(n * 10000) / 10000

const toDefaults = (product: Product | null): ProductFormData => ({
    name: product?.name ?? '',
    sku_code: product?.sku_code ?? '',
    bar_code: product?.bar_code ?? '',
    description: product?.description ?? '',
    category_id: product?.category_id ?? null,
    packaging_id: product?.packaging_id ?? null,
    show_in_pos: product?.show_in_pos ?? true,
    is_purchasable: product?.is_purchasable ?? false,
    // El campo se DIGITA en unidad de empaque (paquetes); product.stock viene en
    // unidad mínima. Convertimos con el packaging embebido del producto.
    stock: String(toPackageStock(product?.stock ?? 0, product?.packaging?.value)),
    cost: product?.cost ?? 0,
    prices: product?.prices?.length
        ? product.prices.map((p) => ({
              id: p.id,
              sale_price: p.sale_price,
              profit: p.profit,
              margin: p.margin
          }))
        : [{ sale_price: 0, profit: 0, margin: 0 }]
})

/** Aplana los issues de zod a un mapa por ruta ("prices.0.sale_price", "prices"). */
const buildErrors = (error: ZodError): Record<string, string> => {
    const map: Record<string, string> = {}
    for (const issue of error.issues) {
        const key = issue.path.join('.')
        if (!(key in map)) map[key] = issue.message
    }
    return map
}

/**
 * Controlador del formulario de producto con runes (equivalente al hook
 * react-hook-form + useFieldArray + zodResolver de pos_app). Valida en vivo tras
 * el primer intento de envío.
 */
export function useProductForm(product: Product | null, onSuccess: () => void) {
    const { create, update } = useProductMutations()
    const c = fromStore(create)
    const u = fromStore(update)
    const packagingsQuery = fromStore(usePackagings())
    // La imagen NO viaja en el payload del producto: es un archivo que se sube
    // aparte, contra el id del item, así que en creación hay que esperar a
    // tenerlo (ver `submit`).
    const image = useProductImage({ imagePath: product?.image, currentUrl: product?.image_url })

    const form = $state<ProductFormData>(toDefaults(product))

    // ── VARIANTES (espejo de placepos) ──────────────────────────────────────
    // Solo existen con la feature activa. `product.variants` solo llega en ese
    // caso; el flag se relee en vivo para mostrar/ocultar la sección.
    const variantsQuery = fromStore(useProductVariantsSetting())
    const variantsEnabled = $derived(isProductVariantsOn(variantsQuery.current.data))
    const initialVariants = toTextFormVariants(product?.variants, product?.packaging?.value)
    const variants = $state<TextFormVariant[]>(initialVariants)
    // Unidades "sin asignar" (total − Σ variantes) al abrir, en paquetes.
    let unassignedStock = $state(
        initialVariants.length > 0
            ? computeUnassignedStock(
                  toPackageStock(product?.stock ?? 0, product?.packaging?.value),
                  initialVariants.map((v) => ({ stock: Number(v.stock) }))
              )
            : 0
    )
    const hasVariants = $derived(variantsEnabled && variants.length > 0)

    // Con variantes el stock total es SIEMPRE la suma (campo de solo lectura).
    $effect(() => {
        if (!hasVariants) return
        const total = String(sumTextVariants(variants))
        if (form.stock !== total) form.stock = total
    })

    // La PRIMERA variante nace con todo el stock actual (no se pierde nada).
    const addVariant = () => {
        variants.push({ name: '', stock: variants.length === 0 ? form.stock || '0' : '0' })
    }
    // Quitar una variante (habiendo otras) elimina sus unidades; al quitar la
    // ÚLTIMA, sus unidades + lo sin asignar quedan como stock simple.
    const removeVariant = (index: number) => {
        variants.splice(index, 1)
        if (variants.length === 0) {
            if (unassignedStock !== 0) {
                const current = parseDecimal(form.stock || '0')
                form.stock = String(Math.max(0, roundTo4(current + unassignedStock)))
            }
            unassignedStock = 0
        }
    }
    const assignUnassigned = (index: number): boolean => {
        const next = assignToVariant(
            variants.map((v) => ({ ...v, stock: parseDecimal(v.stock || '0') })),
            index,
            unassignedStock
        )
        if (!next) return false
        variants[index].stock = String(next[index].stock)
        unassignedStock = 0
        return true
    }
    const discardUnassigned = () => {
        unassignedStock = 0
    }
    let attempted = $state(false)
    let submitError = $state('')
    const isEdit = !!product

    // packaging_value del empaque seleccionado (o 1 si no hay / no cargó aún).
    const packagingValue = (id: number | null): number => {
        if (!id) return 1
        const pkg = (packagingsQuery.current.data ?? []).find((p) => p.id === id)
        return pkg && pkg.value > 0 ? pkg.value : 1
    }

    // packaging_value vigente del stock mostrado, para preservar el stock real
    // (unidad mínima) al cambiar el empaque en edición. Null hasta el primer
    // cambio: ahí `form.packaging_id` aún es el empaque original.
    let prevPackagingValue: number | null = null

    // Debe usarse en lugar de asignar form.packaging_id directamente, para que el
    // campo de stock se reagrupe sin alterar las unidades reales al editar.
    const setPackaging = (id: number | null) => {
        const oldValue = prevPackagingValue ?? packagingValue(form.packaging_id)
        const newValue = packagingValue(id)
        if (isEdit) {
            form.stock = String(repackageStock(parseDecimal(form.stock), oldValue, newValue))
            // Las variantes también se re-empacan (mismas unidades físicas).
            repackageVariants(
                variants.map((v) => ({ ...v, stock: parseDecimal(v.stock || '0') })),
                oldValue,
                newValue
            ).forEach((v, i) => (variants[i].stock = String(v.stock)))
        }
        prevPackagingValue = newValue
        form.packaging_id = id
    }

    const validation = $derived(productSchema.safeParse($state.snapshot(form)))
    const errors = $derived(
        attempted && !validation.success ? buildErrors(validation.error) : {}
    )

    const addPrice = () => {
        if (form.prices.length < MAX_PRICES)
            form.prices.push({ sale_price: 0, profit: 0, margin: 0 })
    }
    const removePrice = (index: number) => {
        if (form.prices.length > 1) form.prices.splice(index, 1)
    }

    const submit = () => {
        attempted = true
        submitError = ''
        if (!validation.success) return
        const data = validation.data

        const variantsResult = buildVariantsSubmission({
            enabled: variantsEnabled,
            variants: $state.snapshot(variants),
            packagingValue: packagingValue(data.packaging_id),
            unassignedStock
        })
        if (!variantsResult.ok) {
            submitError = variantsResult.error
            return
        }

        const cost = data.cost
        const prices: ProductPricePayload[] = data.prices.map((p) => {
            const profit = round2(p.sale_price - cost)
            const margin = p.sale_price > 0 ? round2((profit / p.sale_price) * 100) : 0
            return { ...(p.id ? { id: p.id } : {}), sale_price: p.sale_price, profit, margin }
        })

        const payload: ProductPayload = {
            name: data.name.trim(),
            sku_code: data.sku_code.trim() || undefined,
            bar_code: data.bar_code.trim() || undefined,
            description: data.description.trim() || undefined,
            product_type: product?.product_type ?? 'SIMPLE',
            category_id: data.category_id,
            packaging_id: data.packaging_id,
            show_in_pos: data.show_in_pos,
            is_purchasable: data.is_purchasable,
            // El stock se digita en paquetes; se persiste en unidad mínima
            // (minimal = paquetes × packaging_value), coherente con ventas/compras.
            stock: toMinimalStock(
                variantsResult.stockPackages ?? parseDecimal(data.stock),
                packagingValue(data.packaging_id)
            ),
            cost,
            prices,
            // `variants` SOLO viaja con la feature activa.
            ...(variantsResult.variants ? { variants: variantsResult.variants } : {})
        }

        // En creación el id lo devuelve el backend; en edición ya lo teníamos.
        // Sin id no hay contra qué subir la imagen.
        const handleSaved = async (result: { id: number }) => {
            const savedId = product?.id ?? result.id
            const imageError = await image.syncImage(savedId)
            // El producto YA se guardó: cerrar y avisar del problema de la
            // imagen aparte. Dejar el formulario abierto invitaría a guardar
            // otra vez y crear un duplicado.
            if (imageError) {
                toast.warning(`Producto guardado, pero la imagen no: ${imageError}`)
            }
            onSuccess()
        }

        const handlers = {
            onSuccess: handleSaved,
            onError: (error: unknown) =>
                (submitError = getErrorMessage(error) ?? 'No se pudo guardar el producto.')
        }

        if (isEdit && product) {
            u.current.mutate({ id: product.id, payload }, handlers)
        } else {
            c.current.mutate(payload, handlers)
        }
    }

    return {
        form,
        image,
        setPackaging,
        get errors() {
            return errors
        },
        addPrice,
        removePrice,
        get canAddPrice() {
            return form.prices.length < MAX_PRICES
        },
        get canRemovePrice() {
            return form.prices.length > 1
        },
        submit,
        isEdit,
        // Variantes
        variants,
        addVariant,
        removeVariant,
        assignUnassigned,
        discardUnassigned,
        get variantsEnabled() {
            return variantsEnabled
        },
        get hasVariants() {
            return hasVariants
        },
        get unassignedStock() {
            return unassignedStock
        },
        // `isPending` de la mutación baja a `false` en cuanto el producto se
        // guarda — ANTES de que termine `image.syncImage` dentro de
        // `handleSaved` (async). Sin `|| image.isUploading` el botón se
        // rehabilita con la imagen todavía subiendo, y un segundo clic en ese
        // instante dispara `create.mutate` otra vez → producto duplicado.
        get isSubmitting() {
            return c.current.isPending || u.current.isPending || image.isUploading
        },
        get submitError() {
            return submitError
        }
    }
}
