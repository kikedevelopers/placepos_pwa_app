// Lógica pura de la búsqueda en la conversación y de la ficha (sin React).

import type { TeamMessage } from '$lib/api/requests/teamChat/types'
import { TEAM_SEARCH_MAX_LENGTH, TEAM_SEARCH_MIN_LENGTH } from '../constants'

/** Una letra por letra (sin tildes, en minúscula): las posiciones no se corren. */
const foldChar = (char: string): string =>
    char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().charAt(0) || char

const foldSameLength = (text: string): string =>
    Array.from(text.normalize('NFC'), foldChar).join('')

/** Lo que se le pide al servidor, o `null` si aún es muy corto. */
export const searchTerm = (raw: string): string | null => {
    const term = raw.trim().slice(0, TEAM_SEARCH_MAX_LENGTH)
    return term.length >= TEAM_SEARCH_MIN_LENGTH ? term : null
}

export interface TextPart {
    text: string
    match: boolean
}

/** Parte el texto para resaltar la primera coincidencia, recortando lo de antes. */
export const snippetParts = (text: string, term: string, lead = 24): TextPart[] => {
    const chars = Array.from(text.normalize('NFC').replace(/\s+/g, ' '))
    const needle = Array.from(foldSameLength(term.trim()))
    const hay = chars.map(foldChar)
    const at = needle.length
        ? hay.findIndex((_, start) => needle.every((c, i) => hay[start + i] === c))
        : -1
    if (at < 0) return [{ text: chars.join(''), match: false }]
    const from = Math.max(0, at - lead)
    return [
        {
            text: `${from > 0 ? '…' : ''}${chars.slice(from, at).join('')}`,
            match: false
        },
        { text: chars.slice(at, at + needle.length).join(''), match: true },
        { text: chars.slice(at + needle.length).join(''), match: false }
    ].filter((part) => part.text !== '')
}

/** Separa las fotos de los documentos, respetando el orden. */
export const splitShared = (
    files: TeamMessage[]
): { photos: TeamMessage[]; documents: TeamMessage[] } => {
    const withFile = files.filter((m) => m.attachment && !m.deleted)
    const isPhoto = (m: TeamMessage): boolean => m.attachment!.mime.startsWith('image/')
    return {
        photos: withFile.filter(isPhoto),
        documents: withFile.filter((m) => !isPhoto(m))
    }
}
