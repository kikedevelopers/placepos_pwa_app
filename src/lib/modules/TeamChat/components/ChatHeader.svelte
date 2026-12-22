<script lang="ts">
    import { ChevronLeft, Info, Search } from '@lucide/svelte'
    import type { TeamContact } from '$lib/api/requests/teamChat/types'
    import { presenceLabel } from '../utils/teamChat'
    import MemberAvatar from './MemberAvatar.svelte'

    interface Props {
        contact: TeamContact
        searching: boolean
        onToggleSearch: () => void
        infoOpen: boolean
        onToggleInfo: () => void
        onBack: () => void
    }
    let { contact, searching, onToggleSearch, infoOpen, onToggleInfo, onBack }: Props = $props()

    const BUTTON = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full'
</script>

<header
    class="flex shrink-0 items-center gap-2 border-b border-border/60 bg-card px-2 pb-2"
    style="padding-top:calc(var(--app-safe-top) + 8px)"
>
    <button
        type="button"
        onclick={onBack}
        aria-label="Volver a los chats"
        class="{BUTTON} !w-8 text-muted-foreground md:hidden"
    >
        <ChevronLeft size={24} />
    </button>
    <MemberAvatar name={contact.name} online={contact.is_online} />
    <button type="button" class="min-w-0 flex-1 text-left" onclick={onToggleInfo}>
        <h2 class="truncate text-[15px] font-semibold leading-5">{contact.name}</h2>
        <p class="truncate text-[12px] leading-4 text-muted-foreground">
            <span
                class={contact.is_online
                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                    : ''}
            >
                {presenceLabel(contact)}
            </span>
            · {contact.role_label} · {contact.company_name}
        </p>
    </button>
    <button
        type="button"
        onclick={onToggleSearch}
        aria-label="Buscar en la conversación"
        aria-pressed={searching}
        class="{BUTTON} {searching ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}"
    >
        <Search size={19} />
    </button>
    <button
        type="button"
        onclick={onToggleInfo}
        aria-label="Información del contacto"
        aria-pressed={infoOpen}
        class="{BUTTON} {infoOpen ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}"
    >
        <Info size={19} />
    </button>
</header>
