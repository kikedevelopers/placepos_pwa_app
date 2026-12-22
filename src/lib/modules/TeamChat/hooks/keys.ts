/** Todo cuelga de `['team-chat']`: el evento de tiempo real lo invalida de un golpe. */
export const TEAM_CHAT_KEYS = {
    all: ['team-chat'] as const,
    contacts: ['team-chat', 'contacts'] as const,
    messages: (userId: number) => ['team-chat', 'messages', userId] as const,
    thread: (userId: number, rootId: number) => ['team-chat', 'thread', userId, rootId] as const,
    unreadCount: ['team-chat', 'unread-count'] as const,
    files: (userId: number) => ['team-chat', 'files', userId] as const,
    search: (userId: number, term: string) => ['team-chat', 'search', userId, term] as const
}

/** Mensaje nuevo, lectura o cambio de presencia en el equipo. */
export const TEAM_CHAT_EVENT = 'team-chat:changed'
