import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushSync, mount, unmount } from 'svelte'
import { QueryClient } from '@tanstack/svelte-query'
import { publishRealtime } from '$lib/realtime/bus'
import { goBack, goto, page, resetPage } from '../../../../test-stubs/app-state.svelte'

const api = vi.hoisted(() => ({
    getTeamContacts: vi.fn(),
    getTeamMessages: vi.fn(),
    getTeamThread: vi.fn(),
    markTeamThreadRead: vi.fn(),
    sendTeamMessage: vi.fn(),
    markTeamChatRead: vi.fn(),
    getTeamUnreadCount: vi.fn(),
    deleteTeamMessage: vi.fn(),
    getTeamNotice: vi.fn(),
    acceptTeamNotice: vi.fn(),
    getTeamSharedFiles: vi.fn(),
    searchTeamMessages: vi.fn(),
    getShareableDocuments: vi.fn(),
    getSharedDocument: vi.fn(),
    getTeamSettings: vi.fn(),
    updateTeamSettings: vi.fn()
}))
const permissions = vi.hoisted(() => ({ purchase: true }))
vi.mock('$lib/api/requests/teamChat', () => api)
const push = vi.hoisted(() => ({
    availability: 'granted',
    busy: false,
    error: null,
    refresh: vi.fn(async () => {}),
    enable: vi.fn(async () => true)
}))
vi.mock('$lib/push/pushStore.svelte', () => ({ pushStore: push }))
const dismiss = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('$lib/push/dismiss', async (original) => ({
    ...(await original<typeof import('$lib/push/dismiss')>()),
    dismissNotifications: dismiss
}))
vi.mock('$lib/constants/env', () => ({
    env: { apiBaseUrl: 'https://api.test' }
}))
vi.mock('$lib/hooks/usePermissions.svelte', () => ({
    usePermissions: () => ({
        can: (key: string) => key !== 'canAccessPurchase' || permissions.purchase,
        canViewProfit: false
    })
}))
// Los visores del sistema tienen sus propias pruebas; aquí solo importa abrirlos.
const viewers = vi.hoisted(() => ({ sale: vi.fn(), purchase: vi.fn() }))
vi.mock('$lib/components/TicketViewer/store.svelte', () => ({
    ticketViewer: { open: viewers.sale }
}))
vi.mock('$lib/components/PurchaseViewer/store.svelte', () => ({
    purchaseViewer: { open: viewers.purchase }
}))

const { default: Harness } = await import('./Harness.test.svelte')
const { default: TeamChatView } = await import('../views/TeamChatView.svelte')
const { default: HeaderChatButton } = await import('../components/HeaderChatButton.svelte')

const contact = (user_id: number, name: string, extra: object = {}) => ({
    user_id,
    name,
    is_owner: false,
    role_label: 'Cajero',
    company_id: 1,
    company_name: 'La 28',
    last_message: null,
    unread_count: 0,
    is_online: true,
    presence_since: null,
    ...extra
})
const message = (id: number, body: string, sender_user_id = 9, extra: object = {}) => ({
    id,
    body,
    sender_user_id,
    client_message_id: `c${id}`,
    created_at: `2026-12-21T15:0${id % 10}:00.000Z`,
    ...extra
})
const chat = (messages: object[], extra: object = {}) => ({
    messages,
    has_more: false,
    peer_last_read_id: 0,
    peer_last_delivered_id: 0,
    unread_thread_ids: [],
    ...extra
})
const detail = (replies: object[]) => ({
    root: message(1, '¿Hay café?'),
    replies,
    peer_last_read_id: 0,
    peer_last_delivered_id: 0
})
const card = {
    kind: 'CREDIT',
    id: 4,
    number: 'VTA-3688',
    party_name: 'RICHARD',
    total: 20000,
    balance: 500,
    date: '2026-12-21T15:00:00.000Z'
}

let app: ReturnType<typeof mount> | null = null
let client: QueryClient

const render = (path = '/chats?user=9', component: unknown = TeamChatView) => {
    resetPage(path)
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    app = mount(Harness, {
        target: document.body,
        props: { client, component: component as never }
    })
}

/** Espera a que algo aparezca (consultas y efectos son asíncronos). */
const until = <T>(find: () => T | null | undefined | false): Promise<T> =>
    vi.waitFor(
        () => {
            flushSync()
            const found = find()
            if (!found) throw new Error('aún no')
            return found
        },
        { timeout: 2000, interval: 5 }
    )
const all = <T extends Element = HTMLElement>(
    selector: string,
    root: ParentNode = document.body
) => [...root.querySelectorAll<T>(selector)]
const label = (name: string, root: ParentNode = document.body) =>
    all('[aria-label]', root).find((n) => n.getAttribute('aria-label') === name)
const button = (text: string | RegExp, root: ParentNode = document.body) =>
    all<HTMLButtonElement>('button', root).find((b) => {
        const name =
            b.getAttribute('aria-label') ?? b.textContent?.replace(/\s+/g, ' ').trim() ?? ''
        return typeof text === 'string' ? name === text : text.test(name)
    })
const text = (value: string, root: ParentNode = document.body) =>
    root.textContent?.includes(value) ?? false
const click = async (find: () => HTMLElement | null | undefined) => {
    const node = await until(find)
    node.click()
    flushSync()
}
const write = async (name: string, value: string) => {
    const field = await until(() => label(name) as HTMLTextAreaElement)
    field.value = value
    field.dispatchEvent(new Event('input', { bubbles: true }))
    flushSync()
    return field
}
const enter = (field: HTMLElement, init: KeyboardEventInit = {}) => {
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, ...init }))
    flushSync()
}
const thread = () => label('Hilo')
const openActions = async (body: string) => {
    const row = await until(() => all('.tc-row').find((r) => text(body, r)))
    await click(() => button('Opciones del mensaje', row))
}

const touch = (coarse: boolean) => {
    window.matchMedia = ((query: string) => ({
        matches: coarse && query.includes('coarse'),
        media: query,
        addEventListener() {},
        removeEventListener() {}
    })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
    Object.values(api).forEach((fn) => {
        fn.mockReset()
    })
    viewers.sale.mockReset()
    viewers.purchase.mockReset()
    permissions.purchase = true
    push.availability = 'granted'
    push.enable.mockClear()
    dismiss.mockClear()
    api.getTeamContacts.mockResolvedValue([
        contact(9, 'Ana Ruiz'),
        contact(7, 'Luis Mora', { unread_count: 3 })
    ])
    api.getTeamMessages.mockResolvedValue(chat([message(1, '¿Hay café?')]))
    api.getTeamThread.mockResolvedValue(detail([]))
    api.sendTeamMessage.mockResolvedValue({})
    api.markTeamChatRead.mockResolvedValue(undefined)
    api.markTeamThreadRead.mockResolvedValue(undefined)
    api.deleteTeamMessage.mockResolvedValue(undefined)
    api.getTeamNotice.mockResolvedValue(true)
    api.acceptTeamNotice.mockResolvedValue(undefined)
    api.getTeamSettings.mockResolvedValue({
        cross_branch_enabled: false,
        can_edit: false
    })
    api.getTeamSharedFiles.mockResolvedValue({ files: [], has_more: false })
    api.searchTeamMessages.mockResolvedValue({ messages: [], has_more: false })
    api.getShareableDocuments.mockResolvedValue({
        documents: [card],
        has_more: false
    })
    api.getTeamUnreadCount.mockResolvedValue(0)
    touch(false)
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
})

afterEach(() => {
    if (app) unmount(app)
    app = null
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('entrada a Chats', () => {
    it('el botón del header muestra los sin leer y abre /chats', async () => {
        api.getTeamUnreadCount.mockResolvedValue(120)
        render('/', HeaderChatButton)

        await click(() => button('Chats, 120 sin leer'))
        expect(text('99+')).toBe(true)
        expect(page.url.pathname).toBe('/chats')
    })

    it('sin pendientes no pinta contador', async () => {
        render('/', HeaderChatButton)
        await until(() => api.getTeamUnreadCount.mock.calls.length > 0 && button('Chats'))
    })

    it('la primera vez avisa de los 90 días y deja entrar al aceptar', async () => {
        api.getTeamNotice.mockResolvedValue(false)
        render('/chats')

        await until(() => text('Antes de empezar a chatear'))
        expect(api.getTeamContacts).not.toHaveBeenCalled()
        await click(() => button('Entendido'))
        await until(() => text('Ana Ruiz'))
    })

    it('si aceptar falla, lo explica y no entra', async () => {
        api.getTeamNotice.mockResolvedValue(false)
        api.acceptTeamNotice.mockRejectedValue(new Error('sin red'))
        render('/chats')

        await click(() => button('Entendido'))
        await until(() => text('No se pudo guardar'))
        expect(api.getTeamContacts).not.toHaveBeenCalled()
    })
})

describe('conversación', () => {
    it('lista, abre un chat y "atrás" vuelve a la lista', async () => {
        render('/chats')
        await until(() => text('Ana Ruiz'))
        expect(label('3 sin leer')).toBeTruthy()

        await click(() => button(/Ana Ruiz/))
        expect(page.url.search).toBe('?user=9')
        await until(() => text('¿Hay café?'))

        goBack()
        await until(() => text('Elige a alguien para conversar'))
    })

    it('si el equipo no carga, deja reintentar', async () => {
        api.getTeamContacts.mockRejectedValueOnce(new Error('sin red'))
        render('/chats')

        await click(() => button('Reintentar'))
        await until(() => text('Ana Ruiz'))
    })

    it('envía con Enter; con Shift no', async () => {
        render()
        const field = await write('Mensaje para Ana Ruiz', '  hola  ')
        enter(field, { shiftKey: true })
        expect(api.sendTeamMessage).not.toHaveBeenCalled()

        enter(field)
        await until(() => api.sendTeamMessage.mock.calls.length === 1)
        expect(api.sendTeamMessage.mock.calls[0]).toEqual([
            9,
            { body: 'hola', client_message_id: expect.any(String) }
        ])
    })

    it('en el teléfono Enter salta de línea y se envía con el botón', async () => {
        touch(true)
        render()
        enter(await write('Mensaje para Ana Ruiz', 'hola'))
        expect(api.sendTeamMessage).not.toHaveBeenCalled()

        await click(() => button('Enviar mensaje'))
        await until(() => api.sendTeamMessage.mock.calls.length === 1)
    })

    it('no envía vacío', async () => {
        render()
        enter(await write('Mensaje para Ana Ruiz', '   '))
        expect((button('Enviar mensaje') as HTMLButtonElement).disabled).toBe(true)
        expect(api.sendTeamMessage).not.toHaveBeenCalled()
    })

    it('si falla, deja reintentar con la MISMA llave', async () => {
        api.sendTeamMessage.mockRejectedValueOnce(new Error('sin red'))
        render()
        enter(await write('Mensaje para Ana Ruiz', 'hola'))

        await click(() => button('No se envió. Reintentar'))
        await until(() => api.sendTeamMessage.mock.calls.length === 2)
        const [first, second] = api.sendTeamMessage.mock.calls
        expect(second[1].client_message_id).toBe(first[1].client_message_id)
    })

    it('marca leído lo visto; en segundo plano no', async () => {
        render()
        await until(() => api.markTeamChatRead.mock.calls.length > 0)
        expect(api.markTeamChatRead).toHaveBeenCalledWith(9, 1)
    })

    it('con la app en segundo plano no marca leído', async () => {
        vi.spyOn(document, 'hasFocus').mockReturnValue(false)
        render()
        await until(() => text('¿Hay café?'))
        expect(api.markTeamChatRead).not.toHaveBeenCalled()
    })

    it('un borrado en vivo se tacha al instante', async () => {
        render()
        await until(() => text('¿Hay café?'))
        api.getTeamMessages.mockReturnValue(new Promise(() => {}))

        publishRealtime('team-chat:changed', { reason: 'deleted', message_id: 1 })

        await until(() => text('Mensaje eliminado por el usuario'))
        expect(button('Opciones del mensaje')).toBeUndefined()
    })

    it('elimina lo propio pidiendo confirmación', async () => {
        api.getTeamMessages.mockResolvedValue(chat([message(2, 'mío', 1)]))
        render()
        await openActions('mío')
        await click(() => button('Eliminar mensaje'))
        expect(api.deleteTeamMessage).not.toHaveBeenCalled()

        await click(() => button('Eliminar'))
        await until(() => api.deleteTeamMessage.mock.calls.length === 1)
        expect(api.deleteTeamMessage).toHaveBeenCalledWith(9, 2)
    })

    it('de lo ajeno no ofrece eliminar', async () => {
        render()
        await openActions('¿Hay café?')
        await until(() => button('Responder en hilo'))
        expect(button('Eliminar mensaje')).toBeUndefined()
    })

    it('si no se puede eliminar, lo dice', async () => {
        api.getTeamMessages.mockResolvedValue(chat([message(2, 'mío', 1)]))
        api.deleteTeamMessage.mockRejectedValue(new Error('403'))
        render()
        await openActions('mío')
        await click(() => button('Eliminar mensaje'))
        await click(() => button('Eliminar'))
        await until(() => text('No se pudo eliminar.'))
    })

    it('adjunta, rechaza lo no permitido y sube el archivo', async () => {
        render()
        const input = await until(() =>
            document.querySelector<HTMLInputElement>('[data-testid="chat-file-input"]')
        )
        const choose = (file: File) => {
            Object.defineProperty(input, 'files', {
                value: [file],
                configurable: true
            })
            input.dispatchEvent(new Event('change', { bubbles: true }))
            flushSync()
        }
        choose(new File(['x'], 'video.mp4'))
        await until(() => text('solo se envían imágenes'))

        choose(new File(['x'], 'factura.pdf'))
        await click(() => button('Enviar mensaje'))
        await until(() => api.sendTeamMessage.mock.calls.length === 1)
        expect((api.sendTeamMessage.mock.calls[0][2] as File).name).toBe('factura.pdf')
    })

    it('comparte una factura de las que puede ver', async () => {
        render()
        await click(() => button('Adjuntar'))
        await click(() => button('Compartir Créditos'))
        await click(() => all('[role="checkbox"]')[0])
        await click(() => button('Compartir'))

        await until(() => api.sendTeamMessage.mock.calls.length === 1)
        expect(api.getShareableDocuments).toHaveBeenCalledWith('CREDIT', '', null)
        expect(api.sendTeamMessage.mock.calls[0][1].document).toEqual({
            kind: 'CREDIT',
            id: 4
        })
    })

    it('sin permiso de compras no ofrece compartirlas', async () => {
        permissions.purchase = false
        render()
        await click(() => button('Adjuntar'))
        await until(() => button('Compartir Venta'))
        expect(button('Compartir Compra')).toBeUndefined()
    })

    it('una factura propia se abre con el visor del sistema', async () => {
        api.getTeamMessages.mockResolvedValue(chat([message(3, '', 9, { document: card })]))
        api.getSharedDocument.mockResolvedValue({
            kind: 'CREDIT',
            company: null,
            has_notes: false,
            can_manage: true,
            sale: { id: 4 }
        })
        render()
        await click(() => button('Abrir crédito VTA-3688 de RICHARD'))
        await until(() => viewers.sale.mock.calls.length === 1)
        expect(viewers.sale).toHaveBeenCalledWith(4)
        expect(label('Factura compartida')).toBeUndefined()
    })

    it('si la factura ya no está, lo explica sin abrir el visor', async () => {
        api.getTeamMessages.mockResolvedValue(chat([message(3, '', 9, { document: card })]))
        api.getSharedDocument.mockRejectedValue(new Error('404'))
        render()
        await click(() => button('Abrir crédito VTA-3688 de RICHARD'))
        await until(() => text('No se pudo abrir la factura'))
        expect(viewers.sale).not.toHaveBeenCalled()
    })

    it('el dueño ve la configuración; otros no', async () => {
        api.getTeamSettings.mockResolvedValue({
            cross_branch_enabled: false,
            can_edit: true
        })
        api.updateTeamSettings.mockResolvedValue({
            cross_branch_enabled: true,
            can_edit: true
        })
        render('/chats')
        await click(() => button('Configuración del chat'))
        await click(() => button('Ver otras sucursales'))
        await until(() => api.updateTeamSettings.mock.calls.length === 1)
        expect(api.updateTeamSettings.mock.calls[0][0]).toBe(true)
    })
})

describe('notificaciones', () => {
    it('invita a activarlas desde la lista y las activa con un toque', async () => {
        push.availability = 'default'
        render('/chats')
        await click(() => button('Activar avisos'))
        expect(push.enable).toHaveBeenCalledTimes(1)
    })

    it('ya activas, no estorba', async () => {
        render('/chats')
        await until(() => text('Ana Ruiz'))
        expect(button('Activar avisos')).toBeUndefined()
    })

    it('en iPhone sin instalar explica cómo', async () => {
        push.availability = 'needs-install'
        render('/chats')
        await until(() => text('Agregar a inicio'))
    })

    it('al leer el chat retira su aviso', async () => {
        render()
        await until(() => dismiss.mock.calls.length > 0)
        expect(dismiss).toHaveBeenCalledWith('team-chat-9')
    })
})

describe('historial', () => {
    it('trae los anteriores a partir del más viejo y los antepone', async () => {
        api.getTeamMessages.mockImplementation((_user: number, before?: number | null) =>
            Promise.resolve(
                before
                    ? chat([message(1, 'el primero')])
                    : chat([message(5, 'el último')], { has_more: true })
            )
        )
        render()
        await until(() => text('el primero'))
        expect(api.getTeamMessages).toHaveBeenCalledWith(9, 5)
        const log = document.querySelector('[role="log"]')!.textContent!
        expect(log.indexOf('el primero')).toBeLessThan(log.indexOf('el último'))
    })

    it('si fallan, lo dice y solo reintenta cuando la persona lo pide', async () => {
        let fail = true
        api.getTeamMessages.mockImplementation((_user: number, before?: number | null) => {
            if (!before) return Promise.resolve(chat([message(5, 'el último')], { has_more: true }))
            return fail
                ? Promise.reject(new Error('sin red'))
                : Promise.resolve(chat([message(1, 'el primero')]))
        })
        render()
        await until(() => text('No se pudieron cargar los anteriores'))
        const calls = api.getTeamMessages.mock.calls.length
        await new Promise((resolve) => setTimeout(resolve, 30))
        expect(api.getTeamMessages.mock.calls.length).toBe(calls)

        fail = false
        await click(() => button('Reintentar'))
        await until(() => text('el primero'))
    })
})

describe('búsqueda', () => {
    const search = async () => {
        await click(() => button('Buscar en la conversación'))
        await write('Texto a buscar', 'café')
    }

    it('salta al mensaje encontrado y lo señala', async () => {
        api.searchTeamMessages.mockResolvedValue({
            messages: [message(1, '¿Hay café?')],
            has_more: false
        })
        render()
        await search()
        await click(() => button(/Ana Ruiz.*café/))

        await until(() => document.querySelector('[data-message-id="1"][data-highlighted]'))
        expect(label('Texto a buscar')).toBeUndefined()
    })

    it('sin resultados lo dice', async () => {
        render()
        await search()
        await until(() => text('Sin resultados para "café"'))
    })
})

describe('hilos', () => {
    const openThread = async () => {
        await openActions('¿Hay café?')
        await click(() => button('Responder en hilo'))
        return until(thread)
    }

    it('se abre desde el mensaje, vacío, y sin ofrecer otro hilo dentro', async () => {
        render()
        const aside = await openThread()

        expect(page.url.search).toBe('?user=9&thread=1')
        expect(api.getTeamThread).toHaveBeenCalledWith(9, 1)
        await until(() => text('Sin respuestas todavía', aside))
        await click(() => button('Opciones del mensaje', aside))
        await until(() => button('Copiar texto'))
        expect(button('Responder en hilo')).toBeUndefined()
    })

    it('resume el hilo en el mensaje y "atrás" lo cierra', async () => {
        api.getTeamMessages.mockResolvedValue(
            chat([
                message(1, '¿Hay café?', 9, {
                    thread: {
                        reply_count: 3,
                        unread_count: 2,
                        last_reply_at: '2026-12-21T16:00:00.000Z'
                    }
                })
            ])
        )
        render()
        await click(() => button(/3 respuestas 2 nuevas|3 respuestas/))
        await until(thread)

        goBack()
        await until(() => !thread())
        expect(page.url.search).toBe('?user=9')
    })

    it('responde dentro del hilo', async () => {
        render()
        await openThread()
        enter(await write('Respuesta en el hilo', 'sí'))

        await until(() => api.sendTeamMessage.mock.calls.length === 1)
        expect(api.sendTeamMessage.mock.calls[0][1]).toMatchObject({
            body: 'sí',
            thread_root_id: 1
        })
    })

    it('la respuesta en camino no sale en la conversación', async () => {
        api.sendTeamMessage.mockRejectedValue(new Error('sin red'))
        render()
        const aside = await openThread()
        enter(await write('Respuesta en el hilo', 'solo en el hilo'))

        await until(() => button('No se envió. Reintentar', aside))
        expect(text('solo en el hilo', document.querySelector('[role="log"]')!)).toBe(false)
    })

    it('marca leído hasta la última respuesta ajena', async () => {
        api.getTeamThread.mockResolvedValue(detail([message(2, 'una', 9), message(3, 'mía', 1)]))
        render()
        await openThread()
        await until(() => api.markTeamThreadRead.mock.calls.length > 0)
        expect(api.markTeamThreadRead).toHaveBeenCalledWith(9, 1, 2)
    })

    it('avisa de hilos sin leer aunque su mensaje no esté a la vista', async () => {
        api.getTeamMessages.mockResolvedValue(
            chat([message(8, 'reciente')], { unread_thread_ids: [3, 2] })
        )
        render()
        await click(() => button('Hay respuestas nuevas en 2 hilos'))
        await until(() => api.getTeamThread.mock.calls.length > 0)
        expect(api.getTeamThread).toHaveBeenCalledWith(9, 3)
    })

    it('un resultado de búsqueda dentro de un hilo abre ese hilo', async () => {
        api.searchTeamMessages.mockResolvedValue({
            messages: [message(2, 'aguja', 9, { thread_root_id: 1 })],
            has_more: false
        })
        render()
        await click(() => button('Buscar en la conversación'))
        await write('Texto a buscar', 'aguja')
        await click(() => button(/en un hilo/))
        await until(thread)
        expect(api.getTeamThread).toHaveBeenCalledWith(9, 1)
    })

    it('si no carga, lo explica y deja reintentar', async () => {
        api.getTeamThread.mockRejectedValueOnce(new Error('sin red'))
        render()
        const aside = await openThread()
        await until(() => text('No se pudo abrir el hilo.', aside))
        expect(label('Respuesta en el hilo')).toBeUndefined()

        await click(() => button('Reintentar', aside))
        await until(() => text('Sin respuestas todavía', aside))
    })

    it('al cambiar de persona se cierra', async () => {
        render()
        await openThread()
        await goto('/chats?user=7', { replaceState: true })
        await until(() => !thread())
    })
})
