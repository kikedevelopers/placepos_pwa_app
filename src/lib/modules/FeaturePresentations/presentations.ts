import chatsVideo from '$lib/assets/videos/chats-intro.mp4'

export interface FeaturePresentation {
    /** Identifica la presentación en el servidor. PlacePos usa la MISMA clave. */
    key: string
    title: string
    /** Video vertical (9:16), pensado para el teléfono. */
    video: string
    action: { label: string; path: string }
}

/**
 * Cada función nueva agrega aquí su presentación (al final de la lista). El
 * dueño ve una por vez que abre la app, en orden, hasta cerrarlas todas.
 */
export const PRESENTATIONS: FeaturePresentation[] = [
    {
        key: 'team-chat',
        title: 'Presentamos Chats',
        video: chatsVideo,
        action: { label: 'Abrir Chats', path: '/chats' }
    }
]
