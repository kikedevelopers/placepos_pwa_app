import type { PosProduct, PosVariant } from '$lib/api/requests/pos/types'

// VARIANTES en el POS de la PWA (espejo de placepos `utils/posVariants.ts`).
// Un producto trae `variants` solo con la feature activa y si el producto (o su
// base) las tiene; sin ellas todo el POS se comporta EXACTAMENTE como siempre.

export const getProductVariants = (product: Pick<PosProduct, 'variants'> | null | undefined): PosVariant[] =>
    product?.variants ?? []

/** Variante por defecto al abrir el configurador: la PRIMERA. */
export const getDefaultVariant = (product: Pick<PosProduct, 'variants'> | null | undefined): PosVariant | null =>
    getProductVariants(product)[0] ?? null

export const findVariant = (
    product: Pick<PosProduct, 'variants'> | null | undefined,
    variantId: number | null | undefined
): PosVariant | null => (variantId ? (getProductVariants(product).find((v) => v.id === variantId) ?? null) : null)

/** "BUSO UNDER ARMOUR - Verde". Sin variante, el nombre de siempre. */
export const composeVariantLineName = (productName: string, variantName?: string | null): string =>
    variantName && variantName.trim().length > 0 ? `${productName} - ${variantName.trim()}` : productName
