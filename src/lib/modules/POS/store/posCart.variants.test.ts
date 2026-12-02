import { beforeEach, describe, expect, it } from 'vitest'
import { posCart, type NewCartItem } from './posCart.svelte'

// VARIANTES: identidad de línea = (producto, variante, nota).
const item = (over: Partial<NewCartItem> = {}): NewCartItem => ({
    item_id: 1,
    name: 'BUSO - Verde',
    cost: 50000,
    quantity: 1,
    price: 80000,
    price_mode: 'fixed',
    price_position: 0,
    note: null,
    variant_id: 11,
    ...over
})

describe('posCart · variantes', () => {
    beforeEach(() => {
        posCart.clearCart()
    })

    it('dos colores del mismo producto son DOS líneas', () => {
        posCart.addToCart(item())
        posCart.addToCart(item({ variant_id: 12, name: 'BUSO - Negro' }))
        expect(posCart.cart.map((l) => l.variant_id)).toEqual([11, 12])
        expect(posCart.total).toBe(160000)
    })

    it('el mismo color suma en su línea', () => {
        posCart.addToCart(item())
        posCart.addToCart(item({ quantity: 2 }))
        expect(posCart.cart).toHaveLength(1)
        expect(posCart.cart[0].quantity).toBe(3)
    })

    it('sin variantes: merge idéntico al de siempre', () => {
        posCart.addToCart(item({ variant_id: undefined, name: 'BUSO' }))
        posCart.addToCart(item({ variant_id: null, name: 'BUSO' }))
        expect(posCart.cart).toHaveLength(1)
        expect(posCart.cart[0].quantity).toBe(2)
    })

    it('editar una línea puede cambiarle la variante (y el nombre)', () => {
        posCart.addToCart(item())
        const id = posCart.cart[0].id
        posCart.updateCartItem(id, { variant_id: 12, name: 'BUSO - Negro' })
        expect(posCart.cart[0]).toMatchObject({ variant_id: 12, name: 'BUSO - Negro', total: 80000 })
    })
})
