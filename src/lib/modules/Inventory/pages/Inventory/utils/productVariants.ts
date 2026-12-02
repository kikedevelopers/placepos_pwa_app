import Big from 'big.js'
import { toMinimalStock, toPackageStock } from './baseStock'

// VARIANTES DE PRODUCTO (colores, tallas...) en el formulario del producto base.
// Espejo EXACTO de placepos: src/renderer/src/modules/Inventory/utils/productVariants.ts.
//
// Igual que el campo "Stock disponible", el stock de cada variante se DIGITA en
// unidad de empaque (paquetes) y se persiste en unidad mínima. El stock total
// del producto es la SUMA de sus variantes: con variantes el campo de stock
// deja de ser editable y el backend fija `products.stock = Σ variantes`.
//
// "Sin asignar": lo que entró o salió del total sin pasar por una variante
// (compras, ventas sin variante, imports). Al abrir el formulario se calcula
// como total − Σ variantes y el usuario debe repartirlo (o descartarlo) antes
// de guardar.

/** Variante tal como vive en el formulario. `stock` en paquetes. */
export interface FormVariant {
    id?: number
    name: string
    stock: number
}

/** Variante tal como la devuelve el backend. `stock` en unidad mínima. */
export interface ApiVariant {
    id: number
    name: string
    stock: number
}

/** Variante del payload. `stock` en unidad mínima; sin `id` = nueva. */
export interface PayloadVariant {
    id?: number
    name: string
    stock: number
}

const safe = (value: number | null | undefined): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0

/** API (unidad mínima) → formulario (paquetes del empaque del producto). */
export const toFormVariants = (
    variants: ApiVariant[] | null | undefined,
    packagingValue: number | null | undefined
): FormVariant[] =>
    (variants ?? []).map((v) => ({
        id: v.id,
        name: v.name,
        stock: toPackageStock(safe(v.stock), packagingValue)
    }))

/** Formulario (paquetes) → payload (unidad mínima). Recorta nombres. */
export const toPayloadVariants = (
    variants: FormVariant[],
    packagingValue: number | null | undefined
): PayloadVariant[] =>
    variants.map((v) => ({
        ...(typeof v.id === 'number' && v.id > 0 ? { id: v.id } : {}),
        name: v.name.trim(),
        stock: toMinimalStock(safe(v.stock), packagingValue)
    }))

/** Σ stock de las variantes (Big.js, 4 decimales). */
export const sumVariantStock = (variants: Array<Pick<FormVariant, 'stock'>>): number =>
    variants
        .reduce((acc, v) => acc.plus(safe(v.stock)), new Big(0))
        .round(4, Big.roundHalfUp)
        .toNumber()

/** total − Σ variantes. Positivo = sobran unidades; negativo = faltan. */
export const computeUnassignedStock = (
    totalStock: number,
    variants: Array<Pick<FormVariant, 'stock'>>
): number =>
    new Big(safe(totalStock)).minus(sumVariantStock(variants)).round(4, Big.roundHalfUp).toNumber()

/** Primer nombre repetido (sin importar mayúsculas ni espacios) o `null`. */
export const findDuplicateVariantName = (
    variants: Array<Pick<FormVariant, 'name'>>
): string | null => {
    const seen = new Set<string>()
    for (const v of variants) {
        const key = v.name.trim().toLowerCase()
        if (key.length === 0) continue
        if (seen.has(key)) return v.name.trim()
        seen.add(key)
    }
    return null
}

/**
 * Suma `amount` (puede ser negativo) al stock de la variante `index`. Devuelve
 * `null` si el resultado quedaría negativo (no se puede quitar más de lo que
 * la variante tiene).
 */
export const assignToVariant = (
    variants: FormVariant[],
    index: number,
    amount: number
): FormVariant[] | null => {
    const target = variants[index]
    if (!target) return null
    const next = new Big(safe(target.stock)).plus(safe(amount)).round(4, Big.roundHalfUp)
    if (next.lt(0)) return null
    return variants.map((v, i) => (i === index ? { ...v, stock: next.toNumber() } : v))
}

/** Recalcula los paquetes de cada variante al cambiar el empaque (edición). */
export const repackageVariants = (
    variants: FormVariant[],
    prevPackagingValue: number | null | undefined,
    nextPackagingValue: number | null | undefined
): FormVariant[] =>
    variants.map((v) => ({
        ...v,
        stock: toPackageStock(toMinimalStock(safe(v.stock), prevPackagingValue), nextPackagingValue)
    }))

// ── PWA: el formulario maneja el stock como TEXTO (acepta coma o punto) ──

/** Variante tal como vive en el formulario de la PWA (stock en texto, paquetes). */
export interface TextFormVariant {
    id?: number
    name: string
    stock: string
}

export const toTextFormVariants = (
    variants: ApiVariant[] | null | undefined,
    packagingValue: number | null | undefined
): TextFormVariant[] =>
    toFormVariants(variants, packagingValue).map((v) => ({ ...v, stock: String(v.stock) }))

const parseStock = (text: string): number => {
    const n = Number(String(text ?? '').trim().replace(',', '.'))
    return Number.isFinite(n) ? n : NaN
}

export type VariantsSubmission =
    | { ok: true; variants?: PayloadVariant[]; stockPackages: number | null }
    | { ok: false; error: string }

/**
 * Decide qué variantes viajan al guardar (espejo de `onSubmit` de placepos):
 *   - Feature apagada → `variants` AUSENTE (un backend que no la conoce rechaza
 *     claves desconocidas) y el stock es el digitado (`stockPackages: null`).
 *   - Unidades sin asignar pendientes → error (hay que repartirlas).
 *   - Con variantes → stock = Σ variantes (en paquetes).
 */
export const buildVariantsSubmission = (args: {
    enabled: boolean
    variants: TextFormVariant[]
    packagingValue: number | null | undefined
    unassignedStock: number
}): VariantsSubmission => {
    if (!args.enabled) return { ok: true, stockPackages: null }
    if (args.unassignedStock !== 0) {
        return {
            ok: false,
            error: 'Hay unidades sin asignar a una variante. Asígnalas a una variante o descártalas antes de guardar.'
        }
    }
    const parsed: FormVariant[] = []
    for (const v of args.variants) {
        const name = v.name.trim()
        if (!name) return { ok: false, error: 'Cada variante necesita un nombre.' }
        if (name.length > 80) return { ok: false, error: 'El nombre de la variante admite máximo 80 caracteres.' }
        const stock = parseStock(v.stock)
        if (!Number.isFinite(stock) || stock < 0) {
            return { ok: false, error: `El stock de la variante "${name}" debe ser 0 o mayor.` }
        }
        parsed.push({ ...(v.id ? { id: v.id } : {}), name, stock })
    }
    const duplicated = findDuplicateVariantName(parsed)
    if (duplicated) return { ok: false, error: `La variante "${duplicated}" está repetida.` }
    return {
        ok: true,
        variants: toPayloadVariants(parsed, args.packagingValue),
        stockPackages: parsed.length > 0 ? sumVariantStock(parsed) : null
    }
}

/** Σ de las variantes del formulario (texto) en paquetes; ignora textos inválidos. */
export const sumTextVariants = (variants: TextFormVariant[]): number =>
    sumVariantStock(variants.map((v) => ({ stock: Number.isFinite(parseStock(v.stock)) ? parseStock(v.stock) : 0 })))
