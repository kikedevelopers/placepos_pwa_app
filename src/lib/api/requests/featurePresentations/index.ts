import api from '$lib/api/config'
import type { ApiPayload } from '$lib/api/requests/dashboard/types'

const BASE = '/feature-presentations'

export const getSeenPresentations = async (): Promise<string[]> => {
    const response = await api.get<ApiPayload<{ keys?: string[] }>>(`${BASE}/seen`)
    const keys = response.data.payload?.keys
    // Una respuesta sin lista se trata como fallo: mejor no mostrar nada que repetir.
    if (!Array.isArray(keys)) throw new Error('Respuesta sin lista de presentaciones')
    return keys
}

export const markPresentationSeen = async (key: string): Promise<void> => {
    await api.post(`${BASE}/${key}/seen`)
}
