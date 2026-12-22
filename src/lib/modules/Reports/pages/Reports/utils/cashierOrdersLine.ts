/**
 * Línea "Pedidos" del cajero: cantidad, suma y ganancia. `null` cuando no hay
 * nada que mostrar (sin pedidos, flag desactivado o backend sin el dato).
 */
export const cashierOrdersLine = (cashier: {
    ordersCount?: number
    ordersTotal?: number
    ordersProfit?: number
}): { label: string; total: number; profit: number; margin: number } | null => {
    const count = cashier.ordersCount ?? 0
    if (count <= 0) return null
    const total = cashier.ordersTotal ?? 0
    const profit = cashier.ordersProfit ?? 0
    return {
        label: `Pedidos (${count})`,
        total,
        profit,
        margin: total > 0 ? (profit / total) * 100 : 0
    }
}
