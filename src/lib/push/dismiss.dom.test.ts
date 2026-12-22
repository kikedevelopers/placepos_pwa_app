import { afterEach, describe, expect, it, vi } from 'vitest'
import { dismissNotifications, teamChatTag } from './dismiss'

const worker = (getRegistration: () => Promise<unknown>) =>
    Object.defineProperty(navigator, 'serviceWorker', {
        value: { getRegistration },
        configurable: true
    })

afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker
})

describe('retirar el aviso de un chat leído', () => {
    it('usa la misma etiqueta que el servidor', () => {
        expect(teamChatTag(9)).toBe('team-chat-9')
        expect(teamChatTag(9, 4)).toBe('team-chat-9-4')
    })

    it('cierra solo las de esa etiqueta', async () => {
        const close = vi.fn()
        const getNotifications = vi.fn().mockResolvedValue([{ close }, { close }])
        worker(async () => ({ getNotifications }))
        await dismissNotifications('team-chat-9')
        expect(getNotifications).toHaveBeenCalledWith({ tag: 'team-chat-9' })
        expect(close).toHaveBeenCalledTimes(2)
    })

    it.each([
        ['sin registro', async () => undefined],
        ['si el navegador falla', async () => Promise.reject(new Error('x'))]
    ])('%s no lanza', async (_name, registration) => {
        worker(registration)
        await expect(dismissNotifications('t')).resolves.toBeUndefined()
    })

    it('sin service worker no lanza', async () => {
        await expect(dismissNotifications('t')).resolves.toBeUndefined()
    })
})
