import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushSync, mount, unmount } from 'svelte'
import { QueryClient } from '@tanstack/svelte-query'
import { page, resetPage } from '../../../../test-stubs/app-state.svelte'

const api = vi.hoisted(() => ({
    getSeenPresentations: vi.fn(),
    markPresentationSeen: vi.fn()
}))
vi.mock('$lib/api/requests/featurePresentations', () => api)
const session = vi.hoisted(() => ({ type: 'owner' }))
vi.mock('$lib/hooks/useProfile', async () => {
    const { readable } = await import('svelte/store')
    return {
        useProfile: () =>
            readable({ data: { payload: { user_profile: { id: 9, type: session.type } } } })
    }
})

const { default: Harness } = await import('./Harness.test.svelte')
const { PRESENTATIONS } = await import('../presentations')

let app: ReturnType<typeof mount> | null = null
const open = () => {
    app = mount(Harness, {
        target: document.body,
        props: { client: new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } }) }
    })
    flushSync()
}
const close = () => {
    if (app) unmount(app)
    app = null
    document.body.innerHTML = ''
}
const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 40))
    flushSync()
}
const dialog = () => document.querySelector('[role="dialog"]')
const click = (label: string) => {
    const button = [...document.querySelectorAll('button')].find(
        (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label
    )
    if (!button) throw new Error(`No hay botón ${label}`)
    button.click()
    flushSync()
}
const play = vi.fn<() => Promise<void>>()
const local = () => localStorage.getItem('presentation-seen:9:team-chat')

beforeEach(() => {
    session.type = 'owner'
    play.mockReset().mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
    localStorage.clear()
    resetPage('/')
    api.getSeenPresentations.mockReset().mockResolvedValue([])
    api.markPresentationSeen.mockReset().mockResolvedValue(undefined)
})
afterEach(close)

describe('presentación de funciones nuevas (PWA)', () => {
    it('usa la misma clave que el escritorio', () => {
        expect(PRESENTATIONS.map((p) => p.key)).toEqual(['team-chat'])
    })

    it('el dueño que no la ha visto ve el video, con sonido', async () => {
        open()
        await settle()

        expect(dialog()).not.toBeNull()
        expect(play).toHaveBeenCalledTimes(1)
        expect(document.querySelector('video')?.muted).toBe(false)
        expect(dialog()?.textContent).not.toContain('Toca para escuchar')
        click('Silenciar')
        expect(document.querySelector('video')?.muted).toBe(true)
        expect(api.markPresentationSeen).not.toHaveBeenCalled()
    })

    const blocked = () => Promise.reject(new DOMException('bloqueado', 'NotAllowedError'))

    it('si bloquean el sonido, arranca solo igual y al tocar suena desde el inicio', async () => {
        play.mockImplementationOnce(blocked)
        open()
        await settle()

        const video = document.querySelector('video')!
        expect(play).toHaveBeenCalledTimes(2)
        expect(video.muted).toBe(true)

        video.currentTime = 7
        click('Toca para escuchar')
        await settle()

        expect(play).toHaveBeenCalledTimes(3)
        expect(video.muted).toBe(false)
        expect(video.currentTime).toBe(0)
        expect(dialog()?.textContent).not.toContain('Toca para escuchar')
    })

    it('si no deja arrancar ni en silencio, ofrece reproducir con sonido', async () => {
        play.mockImplementationOnce(blocked).mockImplementationOnce(blocked)
        open()
        await settle()

        click('Reproducir')
        await settle()

        expect(document.querySelector('video')?.muted).toBe(false)
        expect(dialog()?.textContent).not.toContain('Reproducir')
    })

    it('no aparece si ya la cerró en el escritorio', async () => {
        api.getSeenPresentations.mockResolvedValue(['team-chat'])
        open()
        await settle()

        expect(dialog()).toBeNull()
    })

    it.each(['Cerrar', 'Más tarde'])('"%s" la marca para siempre', async (label) => {
        open()
        await settle()
        click(label)

        expect(dialog()).toBeNull()
        expect(api.markPresentationSeen).toHaveBeenCalledWith('team-chat')
        expect(local()).toBe('1')

        close()
        open()
        await settle()
        expect(dialog()).toBeNull()
    })

    it('"Abrir Chats" la marca y lleva al chat', async () => {
        open()
        await settle()
        click('Abrir Chats')

        expect(page.url.pathname).toBe('/chats')
        expect(api.markPresentationSeen).toHaveBeenCalledWith('team-chat')
    })

    it('si no se pudo avisar al servidor, no reaparece y reintenta', async () => {
        localStorage.setItem('presentation-seen:9:team-chat', '1')
        open()
        await settle()

        expect(dialog()).toBeNull()
        expect(api.markPresentationSeen).toHaveBeenCalledWith('team-chat')
    })

    it('no aparece si el servidor no responde', async () => {
        api.getSeenPresentations.mockRejectedValue(new Error('sin red'))
        open()
        await settle()

        expect(dialog()).toBeNull()
    })

    it.each(['employee', 'manager', 'superadmin'])('a un %s no se le consulta', async (type) => {
        session.type = type
        open()
        await settle()

        expect(dialog()).toBeNull()
        expect(api.getSeenPresentations).not.toHaveBeenCalled()
    })
})
