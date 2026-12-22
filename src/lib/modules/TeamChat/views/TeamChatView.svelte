<script lang="ts">
    import { fromStore } from 'svelte/store'
    import { goto } from '$app/navigation'
    import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query'
    import { Loader2 } from '@lucide/svelte'
    import { acceptTeamNotice, getTeamNotice } from '$lib/api/requests/teamChat'
    import RetentionNotice from '../components/RetentionNotice.svelte'
    import TeamChatScreen from './TeamChatScreen.svelte'

    // Antes del primer chat se avisa que todo se borra a los 90 días.
    const queryClient = useQueryClient()
    const notice = fromStore(
        createQuery({ queryKey: ['team-chat-notice'], queryFn: getTeamNotice, staleTime: Infinity })
    )
    const accept = fromStore(
        createMutation({
            mutationFn: acceptTeamNotice,
            onSuccess: () => queryClient.setQueryData(['team-chat-notice'], true)
        })
    )
</script>

{#if notice.current.isLoading}
    <div class="flex h-full items-center justify-center">
        <Loader2 aria-label="Cargando chats" size={20} class="animate-spin text-muted-foreground" />
    </div>
{:else if notice.current.data !== true}
    <RetentionNotice
        onAccept={() => accept.current.mutate()}
        onBack={() => goto('/', { replaceState: true })}
        saving={accept.current.isPending}
        failed={accept.current.isError}
    />
{:else}
    <TeamChatScreen />
{/if}
