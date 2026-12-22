<script lang="ts">
    import { MessageCircle, MessageSquareText, Upload } from '@lucide/svelte'
    import { goto } from '$app/navigation'
    import { page } from '$app/state'
    import { env } from '$lib/constants/env'
    import type { TeamDocumentKind } from '$lib/api/requests/teamChat/types'
    import { idFrom, useTeamChatView } from '../hooks/useTeamChatView.svelte'
    import { buildTeamThread, type BubbleData } from '../utils/teamChat'
    import { addFiles } from '../utils/attachments'
    import MemberList from '../components/MemberList.svelte'
    import MemberAvatar from '../components/MemberAvatar.svelte'
    import ChatHeader from '../components/ChatHeader.svelte'
    import SearchPanel from '../components/SearchPanel.svelte'
    import Thread from '../components/Thread.svelte'
    import Composer from '../components/Composer.svelte'
    import ThreadPanel from '../components/ThreadPanel.svelte'
    import InfoPanel from '../components/InfoPanel.svelte'
    import ShareDocuments from '../components/ShareDocuments.svelte'
    import SharedDocumentViewer from '../components/SharedDocumentViewer.svelte'
    import MessageActions from '../components/MessageActions.svelte'
    import ImageLightbox from '../components/ImageLightbox.svelte'

    // Chats del equipo. En el teléfono: lista y, encima, la conversación. En
    // pantallas anchas: las dos a la vez, con hilo o ficha a la derecha.
    const view = useTeamChatView()
    const selected = $derived(view.selected)
    const selectedId = $derived(view.selectedId)

    // --- Navegación: cada nivel es una entrada del historial, así el gesto de
    // "atrás" del teléfono cierra el hilo y luego la conversación.
    const depth = () => (page.state as { chat_depth?: number }).chat_depth ?? 0
    const open = (path: string, replaceState = false) =>
        goto(path, {
            replaceState,
            noScroll: true,
            keepFocus: true,
            state: { chat_depth: replaceState ? depth() : depth() + 1 }
        })
    const back = (fallback: string) => {
        if (depth() > 0) history.back()
        else void goto(fallback, { replaceState: true, noScroll: true })
    }
    const select = (userId: number) => {
        if (userId !== selectedId) void open(`/chats?user=${userId}`, selectedId !== null)
    }
    const leave = () => void goto('/', { replaceState: true })

    const threadId = $derived(
        selectedId === null ? null : idFrom(page.url.searchParams.get('thread'))
    )
    let threadFocus = $state<number | null>(null)
    const showThread = (rootId: number, focusId: number | null = null) => {
        if (selectedId === null) return
        threadFocus = focusId
        infoOpen = false
        void open(`/chats?user=${selectedId}&thread=${rootId}`, threadId !== null)
    }
    const closeThread = () => back(`/chats?user=${selectedId}`)

    // Cada conversación (`u9`) e hilo (`t41`) conserva su borrador.
    let drafts = $state<Record<string, string>>({})
    let attached = $state.raw<Record<string, File[]>>({})
    let fileError = $state<{ key: string; text: string } | null>(null)
    let dragging = $state(false)
    let sharing = $state<{ kind: TeamDocumentKind; rootId?: number } | null>(null)
    let openDocumentId = $state<number | null>(null)
    let searchingId = $state<number | null>(null)
    let actions = $state<{ bubble: BubbleData; inThread: boolean } | null>(null)
    let image = $state<{ src: string; alt: string } | null>(null)
    let infoOpen = $state(false)
    const searching = $derived(searchingId !== null && searchingId === selectedId)

    // Cambiar de persona cierra lo que era de la anterior.
    $effect(() => {
        void selectedId
        infoOpen = false
        sharing = null
        actions = null
    })

    const chatKey = $derived(`u${selectedId}`)
    const threadKey = $derived(`t${threadId}`)
    const attach = (key: string, incoming: File[]) => {
        const { files, error } = addFiles(attached[key] ?? [], incoming)
        attached = { ...attached, [key]: files }
        fileError = error ? { key, text: error } : null
    }
    const detach = (key: string, index: number) => {
        fileError = null
        attached = { ...attached, [key]: (attached[key] ?? []).filter((_, i) => i !== index) }
    }
    const sent = (key: string) => {
        attached = { ...attached, [key]: [] }
        fileError = null
    }

    const items = $derived(
        selected
            ? buildTeamThread(
                  view.messages,
                  view.outgoing,
                  selected.user_id,
                  view.receipts,
                  new Date(),
                  view.previews,
                  null,
                  env.apiBaseUrl
              )
            : []
    )
    const unreadThreads = $derived(view.thread.data?.unread_thread_ids ?? [])

    const onKeydown = (event: KeyboardEvent) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
            if (selectedId === null) return
            event.preventDefault()
            searchingId = selectedId
        } else if (event.key === 'Escape') {
            // La hoja de compartir y la foto se cierran solas.
            if (sharing || image) return
            if (actions) actions = null
            else if (openDocumentId !== null) openDocumentId = null
            else if (searching) searchingId = null
            else if (threadId !== null) closeThread()
            else infoOpen = false
        }
    }
</script>

<svelte:window onkeydown={onKeydown} />

<div class="relative flex h-full min-h-0 overflow-hidden">
    <div
        class="w-full shrink-0 flex-col bg-card md:flex md:w-[320px] md:border-r md:border-border/60 {selectedId ===
        null
            ? 'flex'
            : 'hidden'}"
    >
        <MemberList
            contacts={view.contacts.data ?? []}
            {selectedId}
            onSelect={select}
            onBack={leave}
            isLoading={view.contacts.isLoading}
            isError={view.contacts.isError}
            onRetry={() => view.contacts.refetch()}
        />
    </div>

    <div
        role="group"
        aria-label="Conversación"
        class="tc-canvas relative min-w-0 flex-1 flex-col md:flex {selectedId === null
            ? 'hidden'
            : 'flex'}"
        ondragover={(event) => {
            if (!selected || !event.dataTransfer?.types.includes('Files')) return
            event.preventDefault()
            dragging = true
        }}
        ondragleave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) dragging = false
        }}
        ondrop={(event) => {
            event.preventDefault()
            dragging = false
            if (selected) attach(chatKey, Array.from(event.dataTransfer?.files ?? []))
        }}
    >
        {#if dragging && selected}
            <div
                class="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-primary bg-card/90"
            >
                <Upload size={24} class="text-primary" />
                <p class="text-[14px] font-semibold">Suelta para adjuntar</p>
                <p class="text-[12px] text-muted-foreground">Fotos, PDF o Excel · máximo 4 MB</p>
            </div>
        {/if}

        {#if selected}
            <ChatHeader
                contact={selected}
                {searching}
                onToggleSearch={() => (searchingId = searching ? null : selected.user_id)}
                {infoOpen}
                onToggleInfo={() => {
                    infoOpen = !infoOpen
                    if (infoOpen && threadId !== null) closeThread()
                }}
                onBack={() => back('/chats')}
            />
            {#if searching}
                {#key selected.user_id}
                    <SearchPanel
                        peerId={selected.user_id}
                        peerName={selected.name}
                        onClose={() => (searchingId = null)}
                        onPick={(messageId, rootId) => {
                            searchingId = null
                            if (rootId) showThread(rootId, messageId)
                            else void view.jumpTo(messageId)
                        }}
                    />
                {/key}
            {/if}
            <!-- Cada persona estrena hilo: el desplazamiento no se hereda. -->
            {#key selected.user_id}
                <Thread
                    name={selected.name}
                    {items}
                    isLoading={view.thread.isLoading}
                    isError={view.thread.isError}
                    onReload={() => view.thread.refetch()}
                    hasOlder={view.older.has_more}
                    loadingOlder={view.older.loading}
                    olderFailed={view.older.failed}
                    onLoadOlder={() => void view.loadOlder()}
                    onSeen={view.markSeen}
                    onRetry={view.retry}
                    onActions={(bubble) => (actions = { bubble, inThread: false })}
                    onOpenImage={(picked) => (image = picked)}
                    onOpenDocument={(id) => (openDocumentId = id)}
                    onOpenThread={(rootId) => showThread(rootId)}
                    focus={view.focus}
                >
                    {#snippet intro()}
                        <div class="mb-2 flex flex-col items-center pt-6 text-center">
                            <MemberAvatar
                                name={selected.name}
                                online={selected.is_online}
                                size="lg"
                            />
                            <p class="mt-3 text-[16px] font-semibold">{selected.name}</p>
                            <p class="text-[12px] text-muted-foreground">
                                {selected.role_label} · {selected.company_name}
                            </p>
                        </div>
                    {/snippet}
                </Thread>
            {/key}
            {#if unreadThreads.length > 0 && threadId === null}
                <button
                    type="button"
                    onclick={() => showThread(unreadThreads[0])}
                    class="mx-auto mb-1 flex shrink-0 items-center gap-1.5 rounded-full bg-card px-3 py-2 text-[12px] font-semibold text-primary shadow-md ring-1 ring-border"
                >
                    <MessageSquareText size={14} />
                    {unreadThreads.length === 1
                        ? 'Hay respuestas nuevas en un hilo'
                        : `Hay respuestas nuevas en ${unreadThreads.length} hilos`}
                </button>
            {/if}
            {#key selected.user_id}
                <Composer
                    name={selected.name}
                    value={drafts[chatKey] ?? ''}
                    onChange={(value) => (drafts[chatKey] = value)}
                    onSend={(body, files) => {
                        view.send(body, files)
                        sent(chatKey)
                    }}
                    files={attached[chatKey] ?? []}
                    onAddFiles={(files) => attach(chatKey, files)}
                    onRemoveFile={(index) => detach(chatKey, index)}
                    fileError={fileError?.key === chatKey ? fileError.text : null}
                    onShare={(kind) => (sharing = { kind })}
                />
            {/key}
        {:else}
            <div class="flex h-full flex-col items-center justify-center px-6 text-center">
                <MessageCircle size={48} strokeWidth={1.25} class="text-muted-foreground/45" />
                <p class="mt-4 text-[15px] font-semibold">Elige a alguien para conversar</p>
                <p class="mt-1 max-w-[42ch] text-[13px] leading-relaxed text-muted-foreground">
                    Escribe a cualquier persona del equipo, incluso de otra sucursal.
                </p>
                {#if selectedId !== null}
                    <button
                        type="button"
                        onclick={() => back('/chats')}
                        class="mt-4 text-[13px] font-semibold text-primary md:hidden"
                    >
                        Volver a los chats
                    </button>
                {/if}
            </div>
        {/if}
    </div>

    {#if selected && threadId !== null}
        {#key `${selected.user_id}-${threadId}`}
            <ThreadPanel
                contact={selected}
                rootId={threadId}
                focusId={threadFocus}
                outgoing={view.outgoing}
                previews={view.previews}
                receipts={view.receipts}
                draft={drafts[threadKey] ?? ''}
                onDraftChange={(value) => (drafts[threadKey] = value)}
                files={attached[threadKey] ?? []}
                onAddFiles={(files) => attach(threadKey, files)}
                onRemoveFile={(index) => detach(threadKey, index)}
                fileError={fileError?.key === threadKey ? fileError.text : null}
                onSend={(body, files) => {
                    view.send(body, files, threadId)
                    sent(threadKey)
                }}
                onShare={(kind) => (sharing = { kind, rootId: threadId })}
                onRetry={view.retry}
                onActions={(bubble) => (actions = { bubble, inThread: true })}
                onOpenImage={(picked) => (image = picked)}
                onOpenDocument={(id) => (openDocumentId = id)}
                onClose={closeThread}
            />
        {/key}
    {:else if selected && infoOpen}
        {#key selected.user_id}
            <InfoPanel
                contact={selected}
                onClose={() => (infoOpen = false)}
                onOpenImage={(picked) => (image = picked)}
            />
        {/key}
    {/if}
</div>

{#if selected && sharing}
    {#key `${selected.user_id}-${sharing.kind}`}
        <ShareDocuments
            kind={sharing.kind}
            name={selected.name}
            onClose={() => (sharing = null)}
            onShare={(documents) => {
                view.shareDocuments(documents, sharing?.rootId)
                sharing = null
            }}
        />
    {/key}
{/if}
{#if openDocumentId !== null}
    {#key openDocumentId}
        <SharedDocumentViewer messageId={openDocumentId} onClose={() => (openDocumentId = null)} />
    {/key}
{/if}
<MessageActions
    bubble={actions?.bubble ?? null}
    onReply={actions && !actions.inThread ? (id) => showThread(id) : undefined}
    onDelete={view.remove}
    onClose={() => (actions = null)}
/>
<ImageLightbox {image} onClose={() => (image = null)} />
