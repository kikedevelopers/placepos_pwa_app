/**
 * Toque de una notificación push con la app ya abierta: el service worker manda
 * la ruta y aquí se navega. Se escucha en la raíz para que funcione desde
 * cualquier pantalla (el POS y Chats están fuera del shell de la app).
 */
export const listenPushNavigation = (navigate: (path: string) => void): (() => void) => {
    if (!('serviceWorker' in navigator)) return () => {}
    const onMessage = (event: MessageEvent) => {
        const data = event.data as { type?: unknown; url?: unknown } | null
        if (data?.type !== 'placepos:navigate' || typeof data.url !== 'string') return
        const target = new URL(data.url, location.origin)
        if (target.origin !== location.origin) return
        navigate(`${target.pathname}${target.search}`)
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
}
