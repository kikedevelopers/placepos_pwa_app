/**
 * Respaldo local de lo ya cerrado: si al cerrar no hubo conexión, no vuelve a
 * salir en este teléfono y la marca se reenvía al servidor la próxima vez.
 */
const storageKey = (userId: number, key: string): string => `presentation-seen:${userId}:${key}`

export const isSeenLocally = (userId: number, key: string): boolean => {
    try {
        return localStorage.getItem(storageKey(userId, key)) !== null
    } catch {
        return false
    }
}

export const markSeenLocally = (userId: number, key: string): void => {
    try {
        localStorage.setItem(storageKey(userId, key), '1')
    } catch {
        // Queda la marca del servidor.
    }
}
