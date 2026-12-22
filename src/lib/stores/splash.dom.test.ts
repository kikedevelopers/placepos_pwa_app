import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushSync, mount, unmount } from 'svelte'
import SplashScreen from '$lib/components/SplashScreen.svelte'
import { SPLASH_MIN_MS, SPLASH_MIN_MS_REDUCED, SplashState } from './splash.svelte'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const settle = () => vi.advanceTimersByTimeAsync(0)

describe('pantalla de arranque', () => {
    it.each([
        [false, SPLASH_MIN_MS],
        [true, SPLASH_MIN_MS_REDUCED]
    ])('al abrir se ve el mínimo (movimiento reducido: %s)', async (reduced, ms) => {
        const splash = new SplashState()
        splash.launch(reduced)
        await vi.advanceTimersByTimeAsync(ms - 1)
        expect(splash.visible).toBe(true)
        await vi.advanceTimersByTimeAsync(1)
        expect(splash.visible).toBe(false)
    })

    it('si la app tarda más, espera a que la suelten', async () => {
        const splash = new SplashState()
        splash.launch(false)
        const release = splash.hold()
        await vi.advanceTimersByTimeAsync(10_000)
        expect(splash.visible).toBe(true)
        release()
        await settle()
        expect(splash.visible).toBe(false)
    })

    it('al pasar de una espera a otra no parpadea', async () => {
        const splash = new SplashState()
        splash.launch(false)
        await vi.advanceTimersByTimeAsync(SPLASH_MIN_MS)
        const session = splash.hold()
        session()
        const profile = splash.hold()
        expect(splash.visible).toBe(true)
        await settle()
        expect(splash.visible).toBe(true)
        profile()
        await settle()
        expect(splash.visible).toBe(false)
    })

    it('soltar dos veces no descuenta la espera de otro', async () => {
        const splash = new SplashState()
        splash.launch(false)
        await vi.advanceTimersByTimeAsync(SPLASH_MIN_MS)
        const first = splash.hold()
        splash.hold()
        first()
        first()
        await settle()
        expect(splash.visible).toBe(true)
    })

    it('muestra la marca de PlacePos', () => {
        const view = mount(SplashScreen, { target: document.body })
        flushSync()
        expect(document.querySelector('img[alt="PlacePos"]')).toBeTruthy()
        expect(document.body.textContent).toContain('Vende. Cobra. Todo cuadra.')
        unmount(view)
        document.body.innerHTML = ''
    })
})
