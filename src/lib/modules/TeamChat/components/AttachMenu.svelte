<script lang="ts">
    import { Camera, FileText, Image, Plus } from '@lucide/svelte'
    import BottomSheet from '$lib/components/BottomSheet.svelte'
    import { usePermissions } from '$lib/hooks/usePermissions.svelte'
    import type { TeamDocumentKind } from '$lib/api/requests/teamChat/types'
    import { TEAM_DOCUMENT_ACCEPT, TEAM_IMAGE_ACCEPT } from '../constants'
    import { DOCUMENT_KINDS, SHARE_KINDS } from '../utils/documents'

    let {
        onPick,
        onShare
    }: { onPick: (files: File[]) => void; onShare: (kind: TeamDocumentKind) => void } = $props()

    const permissions = usePermissions()
    const kinds = $derived(
        SHARE_KINDS.filter((kind) => kind !== 'PURCHASE' || permissions.can('canAccessPurchase'))
    )

    let open = $state(false)
    let picker = $state<HTMLInputElement>()

    const choose = (accept: string, camera = false) => {
        if (!picker) return
        picker.accept = accept
        picker.multiple = !camera
        if (camera) picker.setAttribute('capture', 'environment')
        else picker.removeAttribute('capture')
        picker.click()
        open = false
    }

    const OPTIONS = [
        {
            label: 'Cámara',
            hint: 'Tomar una foto',
            icon: Camera,
            accept: 'image/*',
            camera: true,
            tone: 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
        },
        {
            label: 'Imagen',
            hint: 'JPG, PNG, WEBP o GIF',
            icon: Image,
            accept: TEAM_IMAGE_ACCEPT,
            camera: false,
            tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-400'
        },
        {
            label: 'Archivo',
            hint: 'PDF o Excel',
            icon: FileText,
            accept: TEAM_DOCUMENT_ACCEPT,
            camera: false,
            tone: 'bg-violet-500/15 text-violet-700 dark:text-violet-400'
        }
    ]
    const ROW = 'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-muted'
</script>

<input
    bind:this={picker}
    type="file"
    multiple
    hidden
    data-testid="chat-file-input"
    onchange={(event) => {
        onPick(Array.from(event.currentTarget.files ?? []))
        event.currentTarget.value = ''
    }}
/>
<button
    type="button"
    aria-label="Adjuntar"
    onclick={() => (open = true)}
    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-muted-foreground active:scale-[0.94]"
>
    <Plus size={20} />
</button>

<BottomSheet {open} title="Adjuntar" onClose={() => (open = false)}>
    {#each OPTIONS as option (option.label)}
        {@const Icon = option.icon}
        <button type="button" class={ROW} onclick={() => choose(option.accept, option.camera)}>
            <span
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full {option.tone}"
            >
                <Icon size={18} />
            </span>
            <span>
                <span class="block text-[14px] font-semibold">{option.label}</span>
                <span class="block text-[11.5px] text-muted-foreground">{option.hint}</span>
            </span>
        </button>
    {/each}
    <p class="px-2 py-1 text-[11px] text-muted-foreground">Máximo 4 MB cada uno</p>
    <div class="mx-2 my-1 border-t border-border"></div>
    {#each kinds as kind (kind)}
        {@const meta = DOCUMENT_KINDS[kind]}
        {@const Icon = meta.icon}
        <button
            type="button"
            class={ROW}
            onclick={() => {
                open = false
                onShare(kind)
            }}
        >
            <span
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full {meta.tone}"
            >
                <Icon size={18} />
            </span>
            <span class="text-[14px] font-semibold">{meta.action}</span>
        </button>
    {/each}
</BottomSheet>
