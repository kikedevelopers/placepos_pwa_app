<script lang="ts">
    import { fromStore } from 'svelte/store'
    import { goto } from '$app/navigation'
    import { MessageCircle } from '@lucide/svelte'
    import { useTeamUnread } from '../hooks/useTeamUnread'

    // Entrada a Chats desde el header (sobre el azul de la marca), junto a la campana.
    const unread = fromStore(useTeamUnread())
    const count = $derived(unread.current.data ?? 0)
</script>

<button
    type="button"
    aria-label={count > 0 ? `Chats, ${count} sin leer` : 'Chats'}
    onclick={() => goto('/chats')}
    class="relative flex h-10 w-9 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] duration-100 ease-out active:scale-[0.94] active:bg-white/25"
>
    <MessageCircle size={19} color="white" strokeWidth={2} />
    {#if count > 0}
        <span
            class="absolute right-0 top-0 flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-destructive px-[5px] text-[10.5px] font-bold tabular-nums text-white ring-2 ring-[hsl(var(--primary))]"
        >
            {count > 99 ? '99+' : count}
        </span>
    {/if}
</button>
