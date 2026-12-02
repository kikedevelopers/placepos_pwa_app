import type { CartItem } from '$lib/modules/POS/store/posCart.svelte'
import type { SaleLinePayload } from '$lib/api/requests/pos/types'

/**
 * Línea del payload de POST /sales desde una línea del carrito. `variant_id`
 * SOLO viaja si la línea tiene variante: un backend que no conoce la feature
 * rechaza claves desconocidas, así que una venta sin variantes envía EXACTAMENTE
 * el payload de siempre. Espejo de placepos `utils/saleLinePayload.ts`.
 */
export const toSaleLinePayload = (c: CartItem): SaleLinePayload => ({
    item_id: c.item_id,
    name: c.name,
    cost: c.cost,
    price: c.price,
    quantity: c.quantity,
    total: c.total,
    profit: c.profit,
    margin: c.margin,
    price_mode: c.price_mode,
    price_position: c.price_position,
    note: c.note,
    ...(c.variant_id ? { variant_id: c.variant_id } : {})
})
