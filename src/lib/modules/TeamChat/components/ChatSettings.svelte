<script lang="ts">
    import { toStore, fromStore } from 'svelte/store'
    import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query'
    import { Settings } from '@lucide/svelte'
    import BottomSheet from '$lib/components/BottomSheet.svelte'
    import ToggleSwitch from '$lib/components/ToggleSwitch.svelte'
    import { getTeamSettings, updateTeamSettings } from '$lib/api/requests/teamChat'
    import { TEAM_CHAT_KEYS } from '../hooks/keys'

    // Configuración del chat: solo la ve el dueño.
    const queryClient = useQueryClient()
    const queryKey = [...TEAM_CHAT_KEYS.all, 'settings']
    const settings = fromStore(createQuery({ queryKey, queryFn: getTeamSettings, retry: false }))
    const save = fromStore(
        createMutation(
            toStore(() => ({
                mutationFn: updateTeamSettings,
                onSuccess: (saved: Awaited<ReturnType<typeof updateTeamSettings>>) => {
                    queryClient.setQueryData(queryKey, saved)
                    void queryClient.invalidateQueries({ queryKey: TEAM_CHAT_KEYS.contacts })
                }
            }))
        )
    )
    let open = $state(false)
    const data = $derived(settings.current.data)
</script>

<!-- Sin respuesta (servidor anterior) o sin ser el dueño, no hay botón. -->
{#if data?.can_edit}
    <button
        type="button"
        aria-label="Configuración del chat"
        onclick={() => (open = true)}
        class="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
    >
        <Settings size={17} />
    </button>
    <BottomSheet
        {open}
        title="Configuración del chat"
        onClose={() => {
            open = false
            save.current.reset()
        }}
    >
        <ToggleSwitch
            label="Ver otras sucursales"
            description="Los empleados podrán chatear con personas de otras sucursales. Apagado, ven a sus compañeros y a los administradores."
            checked={save.current.isPending
                ? Boolean(save.current.variables)
                : data.cross_branch_enabled}
            disabled={save.current.isPending}
            onChange={(enabled) => save.current.mutate(enabled)}
        />
        {#if save.current.isError}
            <p role="alert" class="mt-2 text-[12px] font-medium text-destructive">
                No se pudo guardar. Intenta de nuevo.
            </p>
        {/if}
    </BottomSheet>
{/if}
