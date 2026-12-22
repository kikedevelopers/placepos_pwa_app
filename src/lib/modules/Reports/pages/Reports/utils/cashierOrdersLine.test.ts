import { describe, it, expect } from 'vitest'
import { cashierOrdersLine } from './cashierOrdersLine'

describe('cashierOrdersLine', () => {
    it('muestra cantidad, suma, ganancia y margen', () => {
        expect(cashierOrdersLine({ ordersCount: 3, ordersTotal: 200, ordersProfit: 50 })).toEqual({
            label: 'Pedidos (3)',
            total: 200,
            profit: 50,
            margin: 25
        })
    })

    it('no muestra nada sin pedidos o con el flag desactivado', () => {
        expect(cashierOrdersLine({ ordersCount: 0, ordersTotal: 0, ordersProfit: 0 })).toBeNull()
    })

    it('tolera un backend que aún no envía los campos', () => {
        expect(cashierOrdersLine({})).toBeNull()
    })

    it('no divide por cero con un pedido en 0', () => {
        expect(cashierOrdersLine({ ordersCount: 1 })?.margin).toBe(0)
    })
})
