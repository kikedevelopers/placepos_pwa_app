import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushSync, mount, unmount } from 'svelte'

const push = vi.hoisted(() => ({
    availability: 'default',
    busy: false,
    error: null as string | null,
    refresh: vi.fn(async () => {}),
    enable: vi.fn(async () => true)
}))
vi.mock('$lib/push/pushStore.svelte', () => ({ pushStore: push }))

const { default: PushPrompt } = await import('../components/PushPrompt.svelte')
const { PUSH_PROMPT_SNOOZE_MS } = await import('../utils/pushPrompt')

let app: ReturnType<typeof mount> | null = null
const open = () => {
    app = mount(PushPrompt, { target: document.body })
    flushSync()
}
const close = () => {
    if (app) unmount(app)
    app = null
    document.body.innerHTML = ''
}
const card = () => document.querySelector('[aria-label="Activar notificaciones"]')
const click = (text: string) => {
    const button = [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === text
    )
    if (!button) throw new Error(`No hay botón ${text}`)
    button.click()
    flushSync()
}

beforeEach(() => {
    push.availability = 'default'
    push.enable.mockClear()
    localStorage.clear()
})
afterEach(close)

describe('solicitud de notificaciones (PWA)', () => {
    it('si no están activadas, las pide y activa con un toque', () => {
        open()
        click('Activar avisos')

        expect(push.enable).toHaveBeenCalled()
    })

    it.each(['granted', 'unsupported', 'server-off'])('con estado %s no aparece', (state) => {
        push.availability = state
        open()

        expect(card()).toBeNull()
    })

    it.each(['denied', 'needs-install'])('con %s explica sin botón de activar', (state) => {
        push.availability = state
        open()

        expect(card()).not.toBeNull()
        expect(document.body.textContent).not.toContain('Activar avisos')
        click('Entendido')
        expect(card()).toBeNull()
    })

    it('"Más tarde" la esconde unos días y luego vuelve', () => {
        open()
        click('Más tarde')
        close()
        open()
        expect(card()).toBeNull()

        close()
        localStorage.setItem(
            'push-prompt-snoozed-at',
            String(Date.now() - PUSH_PROMPT_SNOOZE_MS - 1)
        )
        open()
        expect(card()).not.toBeNull()
    })
})
