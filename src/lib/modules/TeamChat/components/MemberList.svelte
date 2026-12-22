<script lang="ts">
    import { ChevronLeft, Search } from '@lucide/svelte'
    import type { TeamContact } from '$lib/api/requests/teamChat/types'
    import { filterContacts, presenceLabel } from '../utils/teamChat'
    import { listTimeLabel } from '../utils/dates'
    import { TEAM_RETENTION_DAYS } from '../constants'
    import MemberAvatar from './MemberAvatar.svelte'
    import ChatSettings from './ChatSettings.svelte'
    import PushCard from '$lib/modules/Notifications/components/PushCard.svelte'

    interface Props {
        contacts: TeamContact[]
        selectedId: number | null
        onSelect: (userId: number) => void
        onBack: () => void
        isLoading: boolean
        isError: boolean
        onRetry: () => void
    }
    let { contacts, selectedId, onSelect, onBack, isLoading, isError, onRetry }: Props = $props()

    let search = $state('')
    const visible = $derived(filterContacts(contacts, search))
    const online = $derived(contacts.filter((c) => c.is_online).length)
    // La sucursal solo aporta si el equipo está repartido en varias.
    const showCompany = $derived(new Set(contacts.map((c) => c.company_id)).size > 1)
</script>

<div class="shrink-0 space-y-2.5 px-3 pb-2.5" style="padding-top:calc(var(--app-safe-top) + 10px)">
    <div class="flex items-center gap-1">
        <button
            type="button"
            onclick={onBack}
            aria-label="Volver"
            class="flex h-10 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground active:scale-95"
        >
            <ChevronLeft size={24} />
        </button>
        <h1 class="text-[24px] font-bold leading-7 tracking-[-0.025em]">Chats</h1>
        <ChatSettings />
        {#if contacts.length > 0}
            <p class="ml-auto text-[12px] tabular-nums text-muted-foreground">
                {online} de {contacts.length} en línea
            </p>
        {/if}
    </div>
    <label class="flex h-10 items-center gap-2 rounded-xl bg-muted px-3">
        <Search size={15} class="shrink-0 text-muted-foreground" />
        <input
            type="search"
            bind:value={search}
            placeholder="Buscar persona"
            aria-label="Buscar persona"
            class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
        />
    </label>
    <!-- Solo aparece mientras este dispositivo no tenga los avisos activos. -->
    <PushCard />
</div>

<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
    {#if isLoading}
        <div aria-label="Cargando equipo" class="space-y-1">
            {#each [0, 1, 2, 3, 4, 5] as index (index)}
                <div class="flex items-center gap-3 px-2 py-2.5">
                    <span class="h-11 w-11 animate-pulse rounded-full bg-muted"></span>
                    <span class="flex-1 space-y-2">
                        <span class="block h-3 w-32 animate-pulse rounded bg-muted"></span>
                        <span class="block h-3 w-44 animate-pulse rounded bg-muted"></span>
                    </span>
                </div>
            {/each}
        </div>
    {:else if isError && contacts.length === 0}
        <div class="px-6 py-12 text-center">
            <p class="text-[13.5px] font-semibold">No se pudo cargar el equipo</p>
            <button
                type="button"
                onclick={onRetry}
                class="mt-3 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground"
            >
                Reintentar
            </button>
        </div>
    {:else if visible.length === 0}
        <p class="px-6 py-12 text-center text-[13px] leading-relaxed text-muted-foreground">
            {contacts.length === 0
                ? 'Aún no hay nadie más. Da acceso al sistema a un empleado y aparecerá aquí.'
                : `Nadie coincide con "${search.trim()}".`}
        </p>
    {:else}
        <ul>
            {#each visible as contact (contact.user_id)}
                {@const active = contact.user_id === selectedId}
                {@const unread = contact.unread_count}
                {@const last = contact.last_message}
                {@const quiet = active ? 'text-primary-foreground/80' : 'text-muted-foreground'}
                <li>
                    <button
                        type="button"
                        onclick={() => onSelect(contact.user_id)}
                        aria-current={active}
                        class="relative flex w-full items-center gap-3 rounded-xl py-2.5 pl-4 pr-2.5 text-left {active
                            ? 'bg-primary text-primary-foreground'
                            : 'active:bg-foreground/[0.05]'}"
                    >
                        {#if unread > 0}
                            <span
                                aria-hidden="true"
                                class="absolute left-1.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-primary"
                            ></span>
                        {/if}
                        <MemberAvatar name={contact.name} online={contact.is_online} />
                        <span class="min-w-0 flex-1">
                            <span class="flex items-baseline justify-between gap-2">
                                <span class="truncate text-[14.5px] font-semibold"
                                    >{contact.name}</span
                                >
                                {#if last}
                                    <span class="shrink-0 text-[11px] tabular-nums {quiet}">
                                        {listTimeLabel(last.created_at)}
                                    </span>
                                {/if}
                            </span>
                            <span class="flex items-center justify-between gap-2">
                                <span
                                    class="truncate text-[13px] leading-[1.35] {unread > 0 &&
                                    !active
                                        ? 'font-medium text-foreground'
                                        : quiet}"
                                >
                                    {last
                                        ? `${last.from_me ? 'Tú: ' : ''}${last.preview}`
                                        : [contact.role_label, showCompany && contact.company_name]
                                              .filter(Boolean)
                                              .join(' · ')}
                                </span>
                                {#if unread > 0}
                                    <span
                                        aria-label="{unread} sin leer"
                                        class="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 text-[10.5px] font-bold tabular-nums {active
                                            ? 'bg-primary-foreground text-primary'
                                            : 'bg-primary text-primary-foreground'}"
                                    >
                                        {unread > 99 ? '99+' : unread}
                                    </span>
                                {/if}
                            </span>
                            <span
                                class="block truncate text-[11px] leading-4 {!active &&
                                contact.is_online
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : quiet}"
                            >
                                {presenceLabel(contact)}
                            </span>
                        </span>
                    </button>
                </li>
            {/each}
        </ul>
    {/if}
</div>
<p
    class="shrink-0 px-4 pt-2 text-center text-[11px] text-muted-foreground"
    style="padding-bottom:max(env(safe-area-inset-bottom), 10px)"
>
    Los mensajes se borran a los {TEAM_RETENTION_DAYS} días
</p>
