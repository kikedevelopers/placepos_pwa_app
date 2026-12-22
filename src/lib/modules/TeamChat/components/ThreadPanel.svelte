<script lang="ts">
    import { untrack } from 'svelte'
    import { fromStore } from 'svelte/store'
    import { createQuery, useQueryClient } from '@tanstack/svelte-query'
    import { Loader2, X } from '@lucide/svelte'
    import { dismissNotifications, teamChatTag } from '$lib/push/dismiss'
    import { getTeamThread, markTeamThreadRead } from '$lib/api/requests/teamChat'
    import type { TeamContact, TeamDocumentKind } from '$lib/api/requests/teamChat/types'
    import { env } from '$lib/constants/env'
    import {
        buildTeamThread,
        type BubbleData,
        type OutgoingMessage,
        type Receipts
    } from '../utils/teamChat'
    import { TEAM_CHAT_KEYS } from '../hooks/keys'
    import { isWatching, whenWatching } from '../hooks/useTeamChatView.svelte'
    import MessageBubble from './MessageBubble.svelte'
    import Composer from './Composer.svelte'

    const STICK_PX = 120

    // Un mensaje y todo lo que se ha respondido sobre él, sin salir de la conversación.
    interface Props {
        contact: TeamContact
        rootId: number
        /** Respuesta a señalar (se llegó desde la búsqueda). */
        focusId: number | null
        outgoing: OutgoingMessage[]
        previews: ReadonlyMap<string, string>
        /** Cómo va la conversación principal, para el check del mensaje original. */
        receipts: Receipts
        draft: string
        onDraftChange: (value: string) => void
        files: File[]
        onAddFiles: (files: File[]) => void
        onRemoveFile: (index: number) => void
        fileError: string | null
        onSend: (body: string, files: File[]) => void
        onShare: (kind: TeamDocumentKind) => void
        onRetry: (clientMessageId: string) => void
        onActions: (bubble: BubbleData) => void
        onOpenImage: (image: { src: string; alt: string }) => void
        onOpenDocument: (messageId: number) => void
        onClose: () => void
    }
    let {
        contact,
        rootId,
        focusId,
        outgoing,
        previews,
        receipts,
        draft,
        onDraftChange,
        files,
        onAddFiles,
        onRemoveFile,
        fileError,
        onSend,
        onShare,
        onRetry,
        onActions,
        onOpenImage,
        onOpenDocument,
        onClose
    }: Props = $props()

    const queryClient = useQueryClient()
    // El panel se recrea por cada hilo: los ids no cambian durante su vida.
    const peerId = untrack(() => contact.user_id)
    const threadRootId = untrack(() => rootId)
    const thread = fromStore(
        createQuery({
            queryKey: TEAM_CHAT_KEYS.thread(peerId, threadRootId),
            queryFn: () => getTeamThread(peerId, threadRootId),
            refetchInterval: 45_000,
            refetchOnWindowFocus: true
        })
    )
    const data = $derived(thread.current.data)

    const rootBubble = $derived(
        data
            ? buildTeamThread(
                  [data.root],
                  [],
                  peerId,
                  receipts,
                  new Date(),
                  previews,
                  null,
                  env.apiBaseUrl
              ).flatMap((i) => (i.type === 'message' ? [i.bubble] : []))[0]
            : undefined
    )
    const items = $derived(
        data
            ? buildTeamThread(
                  data.replies,
                  outgoing,
                  peerId,
                  { read: data.peer_last_read_id, delivered: data.peer_last_delivered_id ?? 0 },
                  new Date(),
                  previews,
                  threadRootId,
                  env.apiBaseUrl
              )
            : []
    )
    const replies = $derived(items.flatMap((i) => (i.type === 'message' ? [i.bubble] : [])))
    const count = $derived(replies.filter((b) => !b.deleted).length)

    // Abre por el final y sigue lo nuevo si ya se estaba abajo o lo escribí yo.
    let scroller = $state<HTMLDivElement>()
    let before = { last: '', near: true }
    $effect.pre(() => {
        void replies
        const node = untrack(() => scroller)
        if (node) before.near = node.scrollHeight - node.scrollTop - node.clientHeight < STICK_PX
    })
    $effect(() => {
        const newest = replies.at(-1)
        const node = scroller
        if (!node) return
        const last = newest?.key ?? ''
        if (last !== before.last && (!before.last || newest?.mine || before.near)) {
            node.scrollTop = node.scrollHeight
        }
        before.last = last
    })

    let focused = false
    $effect(() => {
        if (focused || !focusId || !data || !scroller) return
        focused = true
        scroller
            .querySelector(`[data-message-id="${focusId}"]`)
            ?.scrollIntoView?.({ block: 'center' })
    })

    // Leído: al tenerlo abierto y con la app al frente.
    const incomingId = $derived(
        (data?.replies ?? []).reduce(
            (max, m) => (m.sender_user_id === peerId ? Math.max(max, m.id) : max),
            0
        )
    )
    let marked = 0
    $effect(() => {
        const upTo = incomingId
        if (upTo === 0) return
        return untrack(() =>
            whenWatching(() => {
                if (!isWatching() || marked >= upTo) return
                marked = upTo
                void dismissNotifications(teamChatTag(peerId, threadRootId))
                markTeamThreadRead(peerId, threadRootId, upTo)
                    .then(() => queryClient.invalidateQueries({ queryKey: TEAM_CHAT_KEYS.all }))
                    .catch(() => (marked = 0))
            })
        )
    })

    const followImage = () => {
        const node = scroller
        if (node && node.scrollHeight - node.scrollTop - node.clientHeight < 360) {
            node.scrollTop = node.scrollHeight
        }
    }
</script>

<aside
    aria-label="Hilo"
    ondragover={(event) => {
        if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }}
    ondrop={(event) => {
        event.preventDefault()
        onAddFiles(Array.from(event.dataTransfer?.files ?? []))
    }}
    class="absolute inset-0 z-30 flex flex-col bg-background xl:static xl:w-[420px] xl:shrink-0 xl:border-l xl:border-border/60"
>
    <header
        class="flex shrink-0 items-center gap-2 border-b border-border/60 bg-card px-4 pb-2.5"
        style="padding-top:calc(var(--app-safe-top) + 10px)"
    >
        <div class="min-w-0 flex-1">
            <h2 class="text-[15px] font-semibold">Hilo</h2>
            <p class="truncate text-[12px] text-muted-foreground">Con {contact.name}</p>
        </div>
        <button
            type="button"
            onclick={onClose}
            aria-label="Cerrar hilo"
            class="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
        >
            <X size={18} />
        </button>
    </header>

    <div
        bind:this={scroller}
        onloadcapture={followImage}
        class="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2 pb-3 pt-2"
    >
        {#if thread.current.isLoading}
            <div class="flex h-full items-center justify-center">
                <Loader2
                    aria-label="Cargando hilo"
                    size={20}
                    class="animate-spin text-muted-foreground"
                />
            </div>
        {:else if !data || !rootBubble}
            <div role="alert" class="px-4 py-10 text-center">
                <p class="text-[13px] text-muted-foreground">No se pudo abrir el hilo.</p>
                <button
                    type="button"
                    onclick={() => thread.current.refetch()}
                    class="mt-2 text-[13px] font-semibold text-primary"
                >
                    Reintentar
                </button>
            </div>
        {:else}
            <p class="px-2 pt-1 text-[12px] font-semibold">
                {rootBubble.mine ? 'Tú' : contact.name}
            </p>
            <MessageBubble
                bubble={rootBubble}
                groupStart={false}
                groupEnd
                wide
                {onRetry}
                {onActions}
                {onOpenImage}
                {onOpenDocument}
            />
            <div
                class="my-3 flex items-center gap-2 px-2 text-[11.5px] font-semibold text-muted-foreground"
            >
                <span class="shrink-0">
                    {count === 0
                        ? 'Sin respuestas todavía'
                        : count === 1
                          ? '1 respuesta'
                          : `${count} respuestas`}
                </span>
                <span aria-hidden="true" class="h-px flex-1 bg-border"></span>
            </div>
            {#each items as item (item.key)}
                {#if item.type === 'day'}
                    <p
                        class="mb-1 mt-3 text-center text-[11px] font-semibold text-muted-foreground"
                    >
                        {item.label}
                    </p>
                {:else}
                    <MessageBubble
                        bubble={item.bubble}
                        groupStart={item.groupStart}
                        groupEnd={item.groupEnd}
                        wide
                        highlighted={focusId === item.bubble.id}
                        {onRetry}
                        {onActions}
                        {onOpenImage}
                        {onOpenDocument}
                    />
                {/if}
            {/each}
        {/if}
    </div>

    {#if data}
        <Composer
            name={contact.name}
            label="Respuesta en el hilo"
            placeholder="Responder en el hilo…"
            value={draft}
            onChange={onDraftChange}
            {onSend}
            {files}
            {onAddFiles}
            {onRemoveFile}
            {fileError}
            {onShare}
        />
    {/if}
</aside>
