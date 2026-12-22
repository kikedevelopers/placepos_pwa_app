const KEY = 'push-prompt-snoozed-at'
export const PUSH_PROMPT_SNOOZE_MS = 3 * 24 * 60 * 60_000

export const isPushPromptSnoozed = (now = Date.now()): boolean => {
    try {
        const at = Number(localStorage.getItem(KEY))
        return at > 0 && now - at < PUSH_PROMPT_SNOOZE_MS
    } catch {
        return false
    }
}

export const snoozePushPrompt = (now = Date.now()): void => {
    try {
        localStorage.setItem(KEY, String(now))
    } catch {
        // Se volverá a preguntar.
    }
}
