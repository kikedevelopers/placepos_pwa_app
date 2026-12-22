<script lang="ts">
    import { X } from '@lucide/svelte'
    import { formatFileSize } from '$lib/utils/productImage'
    import { fileKind } from '../utils/attachments'
    import FileName from './FileName.svelte'
    import FileTile from './FileTile.svelte'

    // Un archivo elegido que aún no se envía: la foto entera, o nombre y peso.
    let { file, onRemove }: { file: File; onRemove: () => void } = $props()

    const isImage = $derived(fileKind(file.name) === 'image')
    let preview = $state<string | null>(null)
    $effect(() => {
        if (!isImage) return
        const url = URL.createObjectURL(file)
        preview = url
        return () => URL.revokeObjectURL(url)
    })
</script>

<li class="relative shrink-0">
    {#if isImage}
        <span
            title="{file.name} · {formatFileSize(file.size)}"
            class="flex h-24 min-w-[80px] items-center justify-center overflow-hidden rounded-2xl bg-card ring-1 ring-border"
        >
            {#if preview}<img
                    src={preview}
                    alt={file.name}
                    class="h-full w-auto max-w-[200px] object-contain"
                />{/if}
        </span>
    {:else}
        <span
            class="flex h-16 items-center gap-2.5 rounded-2xl bg-card p-2 pr-9 ring-1 ring-border"
        >
            <FileTile name={file.name} />
            <span class="max-w-[140px]">
                <span class="flex text-foreground"><FileName name={file.name} /></span>
                <span class="block text-[11px] tabular-nums text-muted-foreground">
                    {formatFileSize(file.size)}
                </span>
            </span>
        </span>
    {/if}
    <button
        type="button"
        onclick={onRemove}
        aria-label="Quitar {file.name}"
        class="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
    >
        <X size={12} strokeWidth={2.5} />
    </button>
</li>
