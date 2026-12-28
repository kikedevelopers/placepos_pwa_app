import { flushSync, mount, unmount } from 'svelte'
import { onlineManager } from '@tanstack/svelte-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DayHarness from './DayHarness.svelte'

const api = vi.hoisted(() => ({ today: vi.fn(), branches: vi.fn() }))
vi.mock('$lib/api/requests/dashboard', () => ({
    getTodaySummary: api.today,
    getBranchesSummary: api.branches
}))

const summary = (totalSales: number) => ({
    totalSales,
    salesCount: 1,
    cashSales: totalSales,
    transferSales: 0,
    creditSales: 0,
    ordersTotal: 0,
    salesProfit: 0,
    salesSurplus: totalSales,
    salesRealProfit: 0,
    expenses: 0
})

const branches = (sales: number) => ({
    rows: [],
    totals: { sales, profit: 0, margin: 0, expenses: 0, total: sales }
})

let app: ReturnType<typeof mount> | null = null

const render = (card: 'day' | 'branches') => {
    app = mount(DayHarness, { target: document.body, props: { card } })
    flushSync()
}

const button = (name: string) =>
    document.querySelector<HTMLButtonElement>(`button[aria-label^="${name}"]`)!
const input = () => document.querySelector<HTMLInputElement>('input[type="date"]')!
const text = () => document.body.textContent ?? ''

const click = (el: HTMLElement) => {
    el.click()
    flushSync()
}

const choose = (value: string) => {
    input().value = value
    input().dispatchEvent(new Event('change', { bubbles: true }))
    flushSync()
}

const backToToday = () =>
    document.querySelector<HTMLButtonElement>('button[aria-label^="Volver a hoy"]') ?? undefined

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    // 9 p. m. en Bogotá: en UTC ya es el día 29.
    vi.setSystemTime(new Date('2026-12-29T02:00:00Z'))
    api.today.mockReset().mockImplementation(async (date?: string) => summary(date ? 500 : 900))
    api.branches.mockReset().mockImplementation(async (date?: string) => branches(date ? 500 : 900))
})

afterEach(() => {
    if (app) unmount(app)
    app = null
    document.body.innerHTML = ''
    vi.useRealTimers()
    onlineManager.setOnline(true)
})

describe.each([
    { card: 'day' as const, fetcher: () => api.today },
    { card: 'branches' as const, fetcher: () => api.branches }
])('filtro por fecha ($card)', ({ card, fetcher }) => {
    const lastDate = () => fetcher().mock.calls.at(-1)?.[0]

    it('arranca en hoy, sin fecha y con el futuro bloqueado', async () => {
        render(card)
        await vi.waitFor(() => expect(text()).toContain('900'))
        expect(lastDate()).toBeUndefined()
        expect(button('Día siguiente').disabled).toBe(true)
        expect(input().max).toBe('2026-12-28')
        expect(backToToday()).toBeUndefined()
    })

    it('retrocede día a día y vuelve con la flecha', async () => {
        render(card)
        click(button('Día anterior'))
        await vi.waitFor(() => expect(lastDate()).toBe('2026-12-27'))
        expect(text()).toContain('Ayer')
        click(button('Día anterior'))
        await vi.waitFor(() => expect(lastDate()).toBe('2026-12-26'))
        expect(text()).toContain('26 dic')
        click(button('Día siguiente'))
        click(button('Día siguiente'))
        expect(button('Día siguiente').disabled).toBe(true)
        expect(text()).toContain('Hoy')
    })

    it('consulta el día elegido en el calendario y permite volver a hoy', async () => {
        render(card)
        choose('2026-11-03')
        await vi.waitFor(() => expect(lastDate()).toBe('2026-11-03'))
        await vi.waitFor(() => expect(text()).toContain('500'))
        click(backToToday()!)
        await vi.waitFor(() => expect(text()).toContain('900'))
        expect(input().value).toBe('2026-12-28')
    })

    it('no consulta un día futuro', async () => {
        render(card)
        await vi.waitFor(() => expect(text()).toContain('900'))
        choose('2027-01-15')
        expect(input().value).toBe('2026-12-28')
        expect(fetcher().mock.calls.every(([date]) => date === undefined)).toBe(true)
    })

    it('atenúa la cifra anterior mientras carga el nuevo día', async () => {
        render(card)
        await vi.waitFor(() => expect(text()).toContain('900'))
        fetcher().mockImplementation(() => new Promise(() => {}))
        click(button('Día anterior'))
        await vi.waitFor(() => expect(document.querySelector('[aria-busy="true"]')).not.toBeNull())
    })

    it('mantiene el filtro si el día falla, para poder salir', async () => {
        render(card)
        await vi.waitFor(() => expect(text()).toContain('900'))
        fetcher().mockRejectedValue(new Error('boom'))
        click(button('Día anterior'))
        await vi.waitFor(() => expect(document.querySelector('[role="alert"]')).not.toBeNull())
        expect(button('Día siguiente').disabled).toBe(false)
        expect(backToToday()).toBeDefined()
    })

    it('no remonta el filtro al fallar, así no se pierde el foco', async () => {
        render(card)
        await vi.waitFor(() => expect(text()).toContain('900'))
        fetcher().mockRejectedValue(new Error('boom'))
        const previous = button('Día anterior')
        previous.focus()
        click(previous)
        await vi.waitFor(() => expect(document.querySelector('[role="alert"]')).not.toBeNull())
        expect(button('Día anterior')).toBe(previous)
        expect(document.activeElement).toBe(previous)
    })

    it('sin conexión no muestra cifras de otro día bajo la fecha nueva', async () => {
        render(card)
        await vi.waitFor(() => expect(text()).toContain('900'))
        onlineManager.setOnline(false)
        click(button('Día anterior'))
        await vi.waitFor(() => expect(text()).toContain('Sin conexión'))
        expect(text()).not.toContain('900')
        onlineManager.setOnline(true)
        await vi.waitFor(() => expect(text()).toContain('500'))
    })

    it('pasada la medianoche mueve el tope y la etiqueta', async () => {
        render(card)
        click(button('Día anterior'))
        expect(text()).toContain('Ayer')
        vi.setSystemTime(new Date('2026-12-29T05:00:00Z'))
        vi.advanceTimersByTime(30_000)
        flushSync()
        expect(input().max).toBe('2026-12-29')
        expect(text()).toContain('27 dic')
    })

    it('si se borra el campo estando en hoy, lo repone', () => {
        render(card)
        choose('')
        expect(input().value).toBe('2026-12-28')
    })

    it('al salir del campo descarta una fecha fuera de rango', () => {
        render(card)
        choose('1999-01-01')
        input().dispatchEvent(new Event('blur'))
        expect(input().value).toBe('2026-12-28')
    })
})

describe('título de sucursales', () => {
    it('deja de decir "hoy" al ver un día pasado', async () => {
        render('branches')
        await vi.waitFor(() => expect(text()).toContain('Sucursales hoy'))
        click(button('Día anterior'))
        await vi.waitFor(() => expect(text()).not.toContain('Sucursales hoy'))
    })
})
