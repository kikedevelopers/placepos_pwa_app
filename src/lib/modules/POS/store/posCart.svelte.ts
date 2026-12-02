import type { PosCustomer } from '$lib/api/requests/pos'
import type { LoadedAgentOrder } from '../utils/agentOrderCart'
import { roundTo } from '$lib/utils/numbers'

export type CartItem = {
    id: string
    item_id: number
    name: string
    cost: number
    quantity: number
    price: number
    price_mode: 'fixed' | 'manual'
    price_position: number | null
    total: number
    profit: number
    margin: number
    note: string | null
    /**
     * VARIANTE de la línea (colores, tallas...). La identidad de una línea es
     * (producto, variante, nota): dos colores del mismo producto son dos líneas.
     * `name` ya lleva la variante ("BUSO - Verde").
     */
    variant_id?: number | null
}

/**
 * Ítem nuevo para el carrito. `total`/`profit`/`margin` son opcionales: cuando
 * el configurador los provee (modo "cálculo por monto"), el total viene PINADO
 * al monto digitado y NO debe recalcularse desde `price × quantity` (ver
 * `buildConfiguredLine`). Si no vienen, el store los deriva con `lineCalc`.
 */
export type NewCartItem = Omit<CartItem, 'id' | 'total' | 'profit' | 'margin'> &
    Partial<Pick<CartItem, 'total' | 'profit' | 'margin'>>

const lineCalc = (price: number, cost: number, quantity: number) => ({
    total: roundTo(price * quantity, 2),
    profit: roundTo((price - cost) * quantity, 2),
    margin: price > 0 ? roundTo(((price - cost) / price) * 100, 4) : 0
})

/**
 * Usa los valores pinados por el configurador si vienen todos; si no, los
 * deriva. Preserva el total exacto (p. ej. 2.000) del modo cálculo por monto.
 */
const resolveLine = (item: NewCartItem) =>
    item.total != null && item.profit != null && item.margin != null
        ? { total: item.total, profit: item.profit, margin: item.margin }
        : lineCalc(item.price, item.cost, item.quantity)

const sumTotal = (cart: CartItem[]): number => roundTo(cart.reduce((acc, i) => acc + i.total, 0), 2)

const localId = (): string => `cart-${Date.now()}-${Math.round(Math.random() * 1e6)}`

/**
 * Carrito del POS (equivalente al `usePosCart` de zustand en pos_app). En
 * Svelte 5 se modela con una clase singleton con runes: `cart`, `customer` y
 * `total` son `$state`, por lo que leerlos en un componente es reactivo y
 * mutarlos desde código imperativo (handlers, otros hooks) funciona igual.
 *
 * `total` se mantiene sincronizado tras cada mutación (igual que el `set` de
 * zustand recalculaba `total`), para conservar la misma API que consume el
 * `index.tsx` original (`usePosCart((s) => s.total)`).
 */
class PosCartStore {
    cart = $state<CartItem[]>([])
    customer = $state<PosCustomer | null>(null)
    total = $state(0)
    /** Pedido del agente cargado con "Llevar al POS" (se enlaza al registrar). */
    agentOrder = $state<LoadedAgentOrder | null>(null)

    /** Líneas en el carrito (longitud = contador del botón flotante). */
    get count(): number {
        return this.cart.length
    }

    /**
     * Un producto que ya está en el carrito (con la misma nota) NUNCA abre otra
     * línea: se suma la cantidad a UNA sola línea y esa línea toma el precio de
     * la nueva selección (si el cajero cambió el precio, la línea se actualiza).
     * Se prefiere la línea del mismo precio; si no hay, la más reciente. Líneas
     * con notas distintas — p. ej. "con hielo"/"sin hielo" — quedan separadas.
     */
    addToCart(item: NewCartItem): void {
        // VARIANTES: sin variante `(null) === (null)` → idéntico a siempre.
        const productLines = this.cart.filter(
            (c) =>
                c.item_id === item.item_id &&
                (c.note ?? '') === (item.note ?? '') &&
                (c.variant_id ?? null) === (item.variant_id ?? null)
        )
        const existing =
            productLines.find((c) => c.price === item.price) ??
            productLines[productLines.length - 1]
        if (existing) {
            this.cart = this.cart.map((c) => {
                if (c.id !== existing.id) return c
                const quantity = roundTo(c.quantity + item.quantity, 4)
                return {
                    ...c,
                    quantity,
                    price: item.price,
                    price_mode: item.price_mode,
                    price_position: item.price_position,
                    ...lineCalc(item.price, c.cost, quantity)
                }
            })
        } else {
            this.cart = [...this.cart, { ...item, id: localId(), ...resolveLine(item) }]
        }
        this.total = sumTotal(this.cart)
    }

    /** `quantity <= 0` elimina la línea. */
    updateQuantity(id: string, quantity: number): void {
        if (quantity <= 0) {
            this.cart = this.cart.filter((c) => c.id !== id)
            this.total = sumTotal(this.cart)
            return
        }
        this.cart = this.cart.map((c) =>
            c.id === id ? { ...c, quantity, ...lineCalc(c.price, c.cost, quantity) } : c
        )
        this.total = sumTotal(this.cart)
    }

    updateCartItem(id: string, partial: Partial<NewCartItem>): void {
        this.cart = this.cart.map((c) => {
            if (c.id !== id) return c
            const next = { ...c, ...partial }
            return { ...next, ...lineCalc(next.price, next.cost, next.quantity) }
        })
        this.total = sumTotal(this.cart)
    }

    updateItemNote(id: string, note: string): void {
        this.cart = this.cart.map((c) => (c.id === id ? { ...c, note: note || null } : c))
    }

    removeFromCart(id: string): void {
        this.cart = this.cart.filter((c) => c.id !== id)
        this.total = sumTotal(this.cart)
    }

    clearCart(): void {
        this.cart = []
        this.customer = null
        this.total = 0
        this.agentOrder = null
    }

    /**
     * "Llevar al POS": el carrito pasa a ser ESE pedido del agente (reemplaza
     * lo que hubiera; no se mezclan pedidos).
     */
    loadAgentOrder(order: LoadedAgentOrder, items: NewCartItem[]): void {
        this.cart = items.map((item) => ({ ...item, id: localId(), ...resolveLine(item) }))
        this.customer = null
        this.agentOrder = order
        this.total = sumTotal(this.cart)
    }

    setCustomer(customer: PosCustomer): void {
        this.customer = customer
    }

    clearCustomer(): void {
        this.customer = null
    }
}

export const posCart = new PosCartStore()
