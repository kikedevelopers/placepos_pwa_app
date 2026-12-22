<script lang="ts">
    import {
        AlertCircle,
        Ban,
        Check,
        CheckCheck,
        ChevronRight,
        Clock3,
        Download,
        Ellipsis,
        Loader2,
        MessageSquareText
    } from '@lucide/svelte'
    import { formatFileSize } from '$lib/utils/productImage'
    import type { BubbleData } from '../utils/teamChat'
    import { listTimeLabel, messageTimeLabel } from '../utils/dates'
    import { longPress } from '../hooks/longPress'
    import DocumentCard from './DocumentCard.svelte'
    import FileName from './FileName.svelte'
    import FileTile from './FileTile.svelte'

    interface Props {
        bubble: BubbleData
        groupStart: boolean
        groupEnd: boolean
        onRetry: (clientMessageId: string) => void
        /** Abre las opciones del mensaje (responder, copiar, eliminar). */
        onActions: (bubble: BubbleData) => void
        onOpenImage: (image: { src: string; alt: string }) => void
        onOpenDocument: (messageId: number) => void
        /** Se llegó aquí desde la búsqueda. */
        highlighted?: boolean
        /** Sin él (dentro de un hilo) no se muestra el resumen del hilo. */
        onOpenThread?: (rootId: number) => void
        /** En el panel del hilo, que es angosto, la burbuja usa casi todo el ancho. */
        wide?: boolean
    }
    let {
        bubble,
        groupStart,
        groupEnd,
        onRetry,
        onActions,
        onOpenImage,
        onOpenDocument,
        highlighted = false,
        onOpenThread,
        wide = false
    }: Props = $props()

    /** Reloj, un check (enviado), doble (recibido) y doble verde (leído). */
    const STATUS = {
        sending: { icon: Clock3, label: 'Enviando', tone: '' },
        sent: { icon: Check, label: 'Enviado', tone: '' },
        delivered: { icon: CheckCheck, label: 'Recibido', tone: '' },
        seen: { icon: CheckCheck, label: 'Leído', tone: 'text-emerald-500' },
        error: { icon: AlertCircle, label: 'No enviado', tone: 'text-destructive' }
    } as const

    const status = $derived(STATUS[bubble.status])
    const StatusIcon = $derived(status.icon)
    const attachment = $derived(bubble.attachment)
    const mine = $derived(bubble.mine)
    // Cola solo en el último del grupo y si termina en texto.
    const tail = $derived(groupEnd && (!attachment || bubble.body !== '') ? 'tc-tail' : '')
    const surface = $derived(mine ? 'tc-mine' : 'tc-theirs')
    const uploading = $derived(bubble.status === 'sending')
    /** Solo lo confirmado y sin borrar tiene opciones. */
    const actions = $derived(
        !bubble.deleted && bubble.id !== null ? () => onActions(bubble) : undefined
    )
</script>

<div
    data-key={bubble.key}
    data-message-id={bubble.id ?? undefined}
    data-peer={mine ? undefined : 'true'}
    data-highlighted={highlighted || undefined}
    class="tc-row group flex flex-col px-2 {bubble.document && !groupEnd ? 'mb-1.5' : ''} {mine
        ? 'items-end'
        : 'items-start'} {groupStart ? 'mt-3' : bubble.document ? 'mt-2' : 'mt-0.5'}"
>
    <div
        class="flex items-center gap-1.5 {wide
            ? 'max-w-[94%]'
            : 'max-w-[86%] md:max-w-[min(62ch,74%)]'} {mine ? 'flex-row-reverse' : ''}"
    >
        <div class="tc-press min-w-0" use:longPress={actions}>
            {#if bubble.deleted}
                <p
                    class="flex items-center gap-1.5 rounded-[18px] px-3.5 py-2 text-[13px] italic text-muted-foreground ring-1 ring-inset ring-border"
                >
                    <Ban size={14} class="shrink-0" />
                    Mensaje eliminado por el usuario
                </p>
            {:else if bubble.document}
                <DocumentCard
                    document={bubble.document}
                    sending={uploading}
                    onOpen={bubble.id === null ? undefined : () => onOpenDocument(bubble.id!)}
                />
            {:else}
                <div
                    class="tc-bubble min-w-0 rounded-[18px] text-[15px] leading-[1.38] tracking-[-0.005em] {surface} {tail} {attachment?.is_image
                        ? 'p-0.5'
                        : attachment
                          ? 'p-1'
                          : 'px-3.5 py-[7px]'} {uploading ? 'opacity-70' : ''}"
                >
                    {#if attachment?.is_image && attachment.src}
                        <div class="relative">
                            <button
                                type="button"
                                onclick={() =>
                                    onOpenImage({ src: attachment.src!, alt: attachment.name })}
                                aria-label="Ver foto {attachment.name}"
                                class="block w-fit overflow-hidden rounded-[15px] bg-muted"
                            >
                                <img
                                    src={attachment.src}
                                    alt={attachment.name}
                                    class="block h-auto max-h-[320px] min-h-[80px] w-auto min-w-[140px] max-w-[min(280px,68vw)] object-contain"
                                />
                            </button>
                            {#if uploading}
                                <span
                                    class="absolute inset-0 flex items-center justify-center rounded-[15px] bg-black/30"
                                >
                                    <Loader2
                                        aria-label="Subiendo"
                                        size={24}
                                        class="animate-spin text-white"
                                    />
                                </span>
                            {/if}
                        </div>
                    {:else if attachment}
                        {#snippet content()}
                            <FileTile
                                name={attachment.name}
                                class={mine ? 'bg-white text-primary' : ''}
                            />
                            <span class="min-w-0 flex-1">
                                <FileName name={attachment.name} />
                                <span class="block text-[11.5px] tabular-nums opacity-75">
                                    {uploading ? 'Subiendo…' : formatFileSize(attachment.size)}
                                </span>
                            </span>
                            {#if uploading}
                                <Loader2
                                    aria-label="Subiendo"
                                    size={16}
                                    class="shrink-0 animate-spin"
                                />
                            {:else if bubble.id !== null}
                                <Download size={16} class="shrink-0 opacity-70" />
                            {/if}
                        {/snippet}
                        {@const box = `flex w-[260px] max-w-full items-center gap-2.5 rounded-[15px] p-2 pr-3 text-left ${mine ? 'bg-white/15' : 'bg-card/80'}`}
                        {#if bubble.id !== null && attachment.src}
                            <a
                                href={attachment.src}
                                target="_blank"
                                rel="noreferrer"
                                title={attachment.name}
                                aria-label="Abrir {attachment.name}"
                                class={box}
                            >
                                {@render content()}
                            </a>
                        {:else}
                            <span class={box}>{@render content()}</span>
                        {/if}
                    {/if}
                    {#if bubble.body}
                        <p
                            class="whitespace-pre-wrap break-words {attachment
                                ? 'px-2.5 pb-1 pt-1.5'
                                : ''} {attachment?.is_image ? 'w-0 min-w-full' : ''}"
                        >
                            {bubble.body}
                        </p>
                    {/if}
                </div>
            {/if}
        </div>
        {#if actions}
            <button
                type="button"
                onclick={actions}
                aria-label="Opciones del mensaje"
                title="Opciones del mensaje"
                class="tc-more flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-muted focus-visible:opacity-100 group-hover:opacity-100"
            >
                <Ellipsis size={16} />
            </button>
        {/if}
    </div>
    {#if bubble.status === 'error'}
        <button
            type="button"
            onclick={() => onRetry(bubble.client_message_id)}
            class="mt-1 flex items-center gap-1 py-1 text-[12px] font-medium text-destructive"
        >
            <AlertCircle size={12} />
            No se envió. Reintentar
        </button>
    {:else if groupEnd}
        <span class="mt-1 flex items-center gap-1 text-[11px] tabular-nums text-muted-foreground">
            {messageTimeLabel(bubble.created_at)}
            {#if mine && !bubble.deleted}
                <span role="img" aria-label={status.label} class={status.tone}>
                    <StatusIcon size={14} />
                </span>
            {/if}
        </span>
    {/if}
    {#if onOpenThread && bubble.thread && bubble.id !== null}
        <button
            type="button"
            onclick={() => onOpenThread(bubble.id!)}
            class="mt-1 flex items-center gap-1.5 rounded-full bg-card py-1.5 pl-2.5 pr-1.5 text-[12px] shadow-sm ring-1 ring-border active:scale-[0.98]"
        >
            <MessageSquareText size={14} class="text-primary" />
            <span class="font-semibold text-primary">
                {bubble.thread.reply_count === 1
                    ? '1 respuesta'
                    : `${bubble.thread.reply_count} respuestas`}
            </span>
            {#if bubble.thread.unread_count > 0}
                <span
                    class="rounded-full bg-primary px-1.5 py-px text-[11px] font-bold tabular-nums text-primary-foreground"
                >
                    {bubble.thread.unread_count === 1
                        ? '1 nueva'
                        : `${bubble.thread.unread_count} nuevas`}
                </span>
            {/if}
            <span class="tabular-nums text-muted-foreground">
                {listTimeLabel(bubble.thread.last_reply_at)}
            </span>
            <ChevronRight size={14} class="text-muted-foreground" />
        </button>
    {/if}
</div>
