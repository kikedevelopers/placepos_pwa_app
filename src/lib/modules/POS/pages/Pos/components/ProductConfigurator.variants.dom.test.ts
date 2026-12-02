import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushSync, mount, unmount } from 'svelte'

vi.mock('$lib/constants/env', () => ({ env: { apiBaseUrl: 'http://api.test' } }))
vi.mock('$lib/hooks/usePermissions.svelte', () => ({
    usePermissions: () => ({
        canViewProductMargin: true,
        canViewProductProfit: true,
        canViewProductCost: true
    })
}))

const { default: ProductConfigurator } = await import('./ProductConfigurator.svelte')

// VARIANTES en el configurador de la PWA (espejo de placepos):
// primera variante por defecto, se puede cambiar, la línea lleva variant_id y
// el nombre "PRODUCTO - Variante"; sin variantes, todo como siempre.

const BUSO = {
    id: 900,
    name: 'BUSO UNDER ARMOUR',
    cost: 50000,
    bar_code: '',
    sku_code: '',
    packaging_id: null,
    packaging: null,
    prices: [{ id: 1, sale_price: 80000, profit: 30000, margin: 37.5 }],
    parent: null,
    stock: 10,
    image: null,
    image_url: null,
    variants: [
        { id: 11, name: 'Verde', stock: 2, stock_units: 2 },
        { id: 12, name: 'Negro', stock: 6, stock_units: 6 }
    ]
}

const radios = () => [...document.querySelectorAll('[role="radio"]')] as HTMLButtonElement[]
const addButton = () =>
    [...document.querySelectorAll('button')].find((b) => /Agregar/.test(b.textContent ?? '')) as HTMLButtonElement

describe('ProductConfigurator (PWA) · variantes', () => {
    let app: ReturnType<typeof mount> | null = null

    afterEach(() => {
        if (app) unmount(app)
        app = null
        document.body.innerHTML = ''
    })

    const render = (product: typeof BUSO | Omit<typeof BUSO, 'variants'>, initial = null) => {
        const onConfirm = vi.fn()
        app = mount(ProductConfigurator, {
            target: document.body,
            props: {
                visible: true,
                product: product as never,
                initial,
                onClose: vi.fn(),
                onConfirm,
                onShowInfo: vi.fn()
            }
        })
        flushSync()
        return onConfirm
    }

    it('por defecto selecciona la PRIMERA variante y la vende', () => {
        const onConfirm = render(BUSO)
        expect(radios()).toHaveLength(2)
        expect(radios()[0].getAttribute('aria-checked')).toBe('true')
        addButton().click()
        flushSync()
        expect(onConfirm).toHaveBeenCalledWith(
            expect.objectContaining({ variant_id: 11, name: 'BUSO UNDER ARMOUR - Verde' })
        )
    })

    it('el usuario cambia de variante antes de agregar', () => {
        const onConfirm = render(BUSO)
        radios()[1].click()
        flushSync()
        expect(radios()[1].getAttribute('aria-checked')).toBe('true')
        addButton().click()
        flushSync()
        expect(onConfirm).toHaveBeenCalledWith(
            expect.objectContaining({ variant_id: 12, name: 'BUSO UNDER ARMOUR - Negro' })
        )
    })

    it('reabrir una línea selecciona SU variante', () => {
        render(BUSO, {
            price: 80000,
            quantity: 1,
            price_mode: 'fixed',
            price_position: 0,
            note: null,
            variant_id: 12
        } as never)
        expect(radios()[1].getAttribute('aria-checked')).toBe('true')
    })

    it('las variantes van compactas JUSTO debajo de la cantidad, sin rótulo aparte', () => {
        render(BUSO)
        const qtyInput = document.querySelector('input[inputmode="decimal"]') as HTMLInputElement
        const selector = document.querySelector('[data-testid="variant-selector"]') as HTMLElement
        expect(selector).toBeTruthy()
        // El selector sigue a la cantidad en el orden del documento.
        expect(qtyInput.compareDocumentPosition(selector) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        // ...y antes de la lista de precios.
        const pricesLabel = [...document.querySelectorAll('p')].find((p) => p.textContent === 'Lista de Precios')!
        expect(selector.compareDocumentPosition(pricesLabel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        // Sin rótulo "Variante" visible (el grupo conserva su aria-label).
        expect([...document.querySelectorAll('p')].some((p) => p.textContent === 'Variante')).toBe(false)
        expect(selector.getAttribute('aria-label')).toBe('Variante')
    })

    it('el encabezado muestra solo el stock total (la variante ya lo dice su pastilla)', () => {
        render(BUSO)
        const header = [...document.querySelectorAll('p')].find((p) => /^Stock:/.test(p.textContent ?? ''))!
        expect(header.textContent?.trim()).toBe('Stock: 10')
    })

    it('marca la variante agotada sin impedir elegirla', () => {
        const onConfirm = render({
            ...BUSO,
            variants: [...BUSO.variants, { id: 13, name: 'Gris', stock: 0, stock_units: 0 }]
        })
        const gris = radios()[2]
        expect(gris.getAttribute('data-out-of-stock')).toBe('true')
        expect(radios()[0].hasAttribute('data-out-of-stock')).toBe(false)
        gris.click()
        flushSync()
        addButton().click()
        flushSync()
        expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ variant_id: 13 }))
    })

    it('producto SIN variantes: sin selector, línea de siempre', () => {
        const onConfirm = render({ ...BUSO, variants: undefined } as never)
        expect(radios()).toHaveLength(0)
        addButton().click()
        flushSync()
        const arg = onConfirm.mock.calls[0][0]
        expect(arg.name).toBe('BUSO UNDER ARMOUR')
        expect('variant_id' in arg).toBe(false)
    })
})
