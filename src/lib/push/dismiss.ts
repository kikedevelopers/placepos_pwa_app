/** Etiqueta de la notificación de una conversación (igual que en pos_api). */
export const teamChatTag = (userId: number, threadRootId: number | null = null): string =>
    `team-chat-${userId}${threadRootId ? `-${threadRootId}` : ''}`

/** Al leer un chat se retira su aviso de la bandeja del sistema. */
export const dismissNotifications = async (tag: string): Promise<void> => {
    try {
        if (!('serviceWorker' in navigator)) return
        const registration = await navigator.serviceWorker.getRegistration('/')
        const shown = (await registration?.getNotifications?.({ tag })) ?? []
        for (const notification of shown) notification.close()
    } catch {
        // Sin permiso o sin soporte: el aviso se queda, no pasa nada.
    }
}
