<script lang="ts">
    import { Copy, MessageSquareText, Trash2 } from '@lucide/svelte'
    import BottomSheet from '$lib/components/BottomSheet.svelte'
    import type { BubbleData } from '../utils/teamChat'

    interface Props {
        /** `null` = cerrado. */
        bubble: BubbleData | null
        /** Sin él (dentro de un hilo) no se ofrece responder en otro. */
        onReply?: (messageId: number) => void
        onDelete: (messageId: number) => Promise<void>
        onClose: () => void
    }
    let { bubble, onReply, onDelete, onClose }: Props = $props()

    let step = $state<'menu' | 'asking' | 'deleting' | 'failed'>('menu')
    let copyFailed = $state(false)
    $effect(() => {
        void bubble?.key
        step = 'menu'
        copyFailed = false
    })

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(bubble!.body)
            onClose()
        } catch {
            copyFailed = true
        }
    }
    const remove = async () => {
        step = 'deleting'
        try {
            await onDelete(bubble!.id!)
            onClose()
        } catch {
            step = 'failed'
        }
    }

    const ROW =
        'flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-medium active:bg-muted'
</script>

<BottomSheet
    open={bubble !== null}
    title={step === 'menu' ? 'Mensaje' : '¿Eliminar el mensaje?'}
    {onClose}
>
    {#if bubble && step === 'menu'}
        {#if onReply}
            <button
                type="button"
                class={ROW}
                onclick={() => {
                    onReply(bubble.id!)
                    onClose()
                }}
            >
                <MessageSquareText size={18} class="text-primary" />
                Responder en hilo
            </button>
        {/if}
        {#if bubble.body}
            <button type="button" class={ROW} onclick={copy}>
                <Copy size={18} class="text-muted-foreground" />
                Copiar texto
            </button>
        {/if}
        {#if copyFailed}
            <p role="alert" class="px-3 text-[12px] text-destructive">No se pudo copiar.</p>
        {/if}
        {#if bubble.mine}
            <button type="button" class="{ROW} text-destructive" onclick={() => (step = 'asking')}>
                <Trash2 size={18} />
                Eliminar mensaje
            </button>
        {/if}
    {:else if bubble}
        <p class="px-1 text-[13.5px] text-muted-foreground">
            Se borrará para los dos. No se puede deshacer.
        </p>
        {#if step === 'failed'}
            <p role="alert" class="mt-2 px-1 text-[13px] font-medium text-destructive">
                No se pudo eliminar.
            </p>
        {/if}
        <div class="mt-4 flex gap-2">
            <button
                type="button"
                disabled={step === 'deleting'}
                onclick={onClose}
                class="h-11 flex-1 rounded-full bg-muted text-[14px] font-semibold disabled:opacity-60"
            >
                Cancelar
            </button>
            <button
                type="button"
                disabled={step === 'deleting'}
                onclick={remove}
                class="h-11 flex-1 rounded-full bg-destructive text-[14px] font-semibold text-destructive-foreground disabled:opacity-60"
            >
                {step === 'deleting' ? 'Eliminando…' : 'Eliminar'}
            </button>
        </div>
    {/if}
</BottomSheet>
