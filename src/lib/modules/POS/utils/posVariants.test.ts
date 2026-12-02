import { describe, it, expect } from 'vitest'
import { composeVariantLineName, findVariant, getDefaultVariant, getProductVariants } from './posVariants'
import { toSaleLinePayload } from './saleLinePayload'
import type { CartItem } from '$lib/modules/POS/store/posCart.svelte'

const VARIANTS = [
    { id: 11, name: 'Verde', stock: 2, stock_units: 2 },
    { id: 12, name: 'Negro', stock: 6, stock_units: 6 }
]

const line = (over: Partial<CartItem> = {}): CartItem => ({
    id: 'l',
    item_id: 1,
    name: 'BUSO',
    cost: 50000,
    quantity: 1,
    price: 80000,
    price_mode: 'fixed',
    price_position: 0,
    total: 80000,
    profit: 30000,
    margin: 37.5,
    note: null,
    ...over
})

describe('posVariants (PWA)', () => {
    it('sin variantes: vacío y sin default', () => {
        expect(getProductVariants({})).toEqual([])
        expect(getDefaultVariant(null)).toBeNull()
    })
    it('la variante por defecto es la PRIMERA', () => {
        expect(getDefaultVariant({ variants: VARIANTS })?.id).toBe(11)
    })
    it('findVariant', () => {
        expect(findVariant({ variants: VARIANTS }, 12)?.name).toBe('Negro')
        expect(findVariant({ variants: VARIANTS }, 9)).toBeNull()
        expect(findVariant({ variants: VARIANTS }, null)).toBeNull()
    })
    it('nombre compuesto', () => {
        expect(composeVariantLineName('BUSO', 'Verde')).toBe('BUSO - Verde')
        expect(composeVariantLineName('BUSO', null)).toBe('BUSO')
    })
})

describe('toSaleLinePayload (PWA)', () => {
    it('sin variante: payload exacto de siempre', () => {
        const p = toSaleLinePayload(line())
        expect('variant_id' in p).toBe(false)
    })
    it('con variante la envía; null no', () => {
        expect(toSaleLinePayload(line({ variant_id: 12 })).variant_id).toBe(12)
        expect('variant_id' in toSaleLinePayload(line({ variant_id: null }))).toBe(false)
    })
})
