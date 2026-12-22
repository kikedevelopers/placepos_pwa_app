import { afterEach, describe, expect, it, vi } from 'vitest'
import { listenPushNavigation } from './navigation'

const worker = () => {
    const target = new EventTarget()
    Object.defineProperty(navigator, 'serviceWorker', {
        value: target,
        configurable: true
    })
    return target
}
const post = (target: EventTarget, data: unknown) =>
    target.dispatchEvent(new MessageEvent('message', { data }))

afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker
})

describe('toque de una notificación con la app abierta', () => {
    it('navega a la conversación y al hilo', () => {
        const sw = worker()
        const navigate = vi.fn()
        const stop = listenPushNavigation(navigate)
        post(sw, {
            type: 'placepos:navigate',
            url: `${location.origin}/chats?user=9&thread=4`
        })
        expect(navigate).toHaveBeenCalledWith('/chats?user=9&thread=4')

        stop()
        post(sw, { type: 'placepos:navigate', url: '/chats?user=1' })
        expect(navigate).toHaveBeenCalledTimes(1)
    })

    it.each([
        ['otro origen', { type: 'placepos:navigate', url: 'https://otro.example/chats' }],
        ['otro tipo', { type: 'otra-cosa', url: '/chats' }],
        ['sin ruta', { type: 'placepos:navigate' }],
        ['vacío', null]
    ])('ignora: %s', (_name, data) => {
        const sw = worker()
        const navigate = vi.fn()
        listenPushNavigation(navigate)
        post(sw, data)
        expect(navigate).not.toHaveBeenCalled()
    })

    it('sin service worker no hace nada', () => {
        expect(() => listenPushNavigation(vi.fn())()).not.toThrow()
    })
})
