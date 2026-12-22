<script lang="ts">
    import { Download, X } from '@lucide/svelte'
    import { portal } from '$lib/actions/portal'

    let { image, onClose }: { image: { src: string; alt: string } | null; onClose: () => void } =
        $props()

    // En captura: Escape cierra la foto sin cerrar además lo que hay debajo.
    $effect(() => {
        if (!image) return
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            event.stopPropagation()
            onClose()
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
    })
</script>

{#if image}
    <div
        use:portal
        role="dialog"
        aria-modal="true"
        aria-label={image.alt}
        class="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 motion-safe:animate-fade-in"
    >
        <button type="button" aria-label="Cerrar foto" class="absolute inset-0" onclick={onClose}
        ></button>
        <img
            src={image.src}
            alt={image.alt}
            class="relative max-h-[88dvh] max-w-full object-contain"
        />
        <div
            class="absolute inset-x-0 top-0 flex justify-end gap-2 px-4"
            style="padding-top:calc(var(--app-safe-top) + 12px)"
        >
            <a
                href={image.src}
                target="_blank"
                rel="noreferrer"
                download={image.alt}
                aria-label="Descargar foto"
                class="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
            >
                <Download size={18} />
            </a>
            <button
                type="button"
                aria-label="Cerrar"
                onclick={onClose}
                class="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
            >
                <X size={20} />
            </button>
        </div>
    </div>
{/if}
