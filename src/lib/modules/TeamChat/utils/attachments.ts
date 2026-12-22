import { TEAM_FILE_MAX_BYTES, TEAM_FILES_PER_SEND } from '../constants'

export type FileKind = 'image' | 'pdf' | 'excel'

const EXTENSIONS: Record<string, FileKind> = {
    jpg: 'image',
    jpeg: 'image',
    png: 'image',
    webp: 'image',
    gif: 'image',
    pdf: 'pdf',
    xls: 'excel',
    xlsx: 'excel'
}

export const extensionOf = (name: string): string =>
    name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : ''

export const fileKind = (name: string): FileKind | null => EXTENSIONS[extensionOf(name)] ?? null

/** Por qué no se puede adjuntar, o `null` si sirve. El servidor lo revalida. */
export const attachmentError = (file: Pick<File, 'name' | 'size'>): string | null => {
    if (!fileKind(file.name)) return `${file.name}: solo se envían imágenes, PDF o Excel.`
    if (file.size === 0) return `${file.name}: el archivo está vacío.`
    if (file.size > TEAM_FILE_MAX_BYTES) return `${file.name}: pesa más de 4 MB.`
    return null
}

/** Suma archivos a los ya elegidos, con los rechazos explicados. */
export const addFiles = (
    current: File[],
    incoming: File[]
): { files: File[]; error: string | null } => {
    const files = [...current]
    let error: string | null = null
    for (const file of incoming) {
        const problem = attachmentError(file)
        if (problem) {
            error = problem
        } else if (files.length >= TEAM_FILES_PER_SEND) {
            error = `Máximo ${TEAM_FILES_PER_SEND} archivos por envío.`
        } else {
            files.push(file)
        }
    }
    return { files, error }
}
