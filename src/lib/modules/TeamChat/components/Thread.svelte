<script lang="ts">
    import { untrack, type Snippet } from 'svelte'
    import { ChevronDown, Loader2 } from '@lucide/svelte'
    import type { BubbleData, TeamThreadItem } from '../utils/teamChat'
    import { TEAM_RETENTION_DAYS } from '../constants'
    import MessageBubble from './MessageBubble.svelte'

    /** Si está a menos de esto del final, un mensaje nuevo lo arrastra hacia abajo. */
    const STICK_PX = 120
    /** Los anteriores se piden cuando falta esto (o dos pantallas) para llegar arriba. */
    const PREFETCH_PX = 1200
    /** Margen para dar por visto un mensaje que asoma casi entero. */
    const VISIBLE_SLACK_PX = 24

    interface Props {
        items: TeamThreadItem[]
        name: string
        isLoading: boolean
        isError: boolean
        onReload: () => void
        hasOlder: boolean
        loadingOlder: boolean
        /** La última carga de anteriores falló: se espera a que la persona reintente. */
        olderFailed: boolean
        onLoadOlder: () => void
        /** El mensaje ajeno más nuevo que ya se ha visto en pantalla. */
        onSeen: (messageId: number) => void
        onRetry: (clientMessageId: string) => void
        onActions: (bubble: BubbleData) => void
        onOpenImage: (image: { src: string; alt: string }) => void
        onOpenDocument: (messageId: number) => void
        onOpenThread: (rootId: number) => void
        /** Mensaje al que saltar; `nonce` permite repetir el salto. */
        focus?: { id: number; nonce: number } | null
        /** Presentación de la persona, arriba del todo cuando no hay más historial. */
        intro?: Snippet
    }
    let {
        items,
        name,
        isLoading,
        isError,
        onReload,
        hasOlder,
        loadingOlder,
        olderFailed,
        onLoadOlder,
        onSeen,
        onRetry,
        onActions,
        onOpenImage,
        onOpenDocument,
        onOpenThread,
        intro,
        focus
    }: Props = $props()

    let scroller = $state<HTMLDivElement>()
    let seen = $state<number | null>(null)
    let seenId = 0

    const bubbles = $derived(items.flatMap((i) => (i.type === 'message' ? [i.bubble] : [])))
    const incoming = $derived(bubbles.filter((b) => !b.mine && b.id !== null))
    // Lo que llegó más abajo de lo que se ha visto.
    const unseen = $derived(
        seen === null ? 0 : incoming.filter((b) => !b.deleted && b.id! > seen!).length
    )

    /** Visto = su final ya entró en pantalla. */
    const reportSeen = () => {
        const node = scroller
        if (!node || incoming.length === 0) return
        const limit = node.scrollTop + node.clientHeight + VISIBLE_SLACK_PX
        const visible = [...node.querySelectorAll<HTMLElement>('[data-peer]')].filter(
            (row) => row.offsetTop + row.offsetHeight <= limit
        )
        const id = Number(visible.at(-1)?.dataset.messageId ?? 0)
        if (id > seenId) {
            seenId = id
            onSeen(id)
        }
        seen = seenId
    }

    const loadOlderIfClose = () => {
        const node = scroller
        if (!node || !hasOlder || loadingOlder || olderFailed) return
        if (bubbles.length === 0) return
        if (node.scrollTop < Math.max(PREFETCH_PX, node.clientHeight * 2)) onLoadOlder()
    }

    // Antes de pintar se anota dónde estaba; después se decide: seguir lo nuevo o
    // quedarse quieto compensando lo que se insertó arriba.
    let before = { first: '', last: '', height: 0, top: 0, client: 0 }
    $effect.pre(() => {
        void bubbles
        const node = untrack(() => scroller)
        if (!node) return
        before.height = node.scrollHeight
        before.top = node.scrollTop
        before.client = node.clientHeight
    })
    $effect(() => {
        const list = bubbles
        const node = scroller
        if (!node) return
        untrack(() => {
            const first = list[0]?.key ?? ''
            const newest = list.at(-1)
            const last = newest?.key ?? ''
            const near = before.height - before.top - before.client < STICK_PX
            if (last !== before.last && (!before.last || newest?.mine || near)) {
                node.scrollTop = node.scrollHeight
            } else if (first !== before.first && before.first) {
                node.scrollTop = before.top + (node.scrollHeight - before.height)
            }
            before.first = first
            before.last = last
            reportSeen()
            loadOlderIfClose()
        })
    })

    // Salto desde la búsqueda: centra el mensaje y lo señala un momento.
    let highlighted = $state<number | null>(null)
    $effect(() => {
        const target = focus
        if (!target || !scroller) return
        const node = scroller.querySelector(`[data-message-id="${target.id}"]`)
        if (!node) return
        node.scrollIntoView?.({ block: 'center' })
        highlighted = target.id
        const timer = setTimeout(() => (highlighted = null), 1800)
        return () => clearTimeout(timer)
    })

    // Si el hueco se encoge (teclado, adjuntos), el final sigue a la vista.
    $effect(() => {
        const node = scroller
        if (!node || typeof ResizeObserver === 'undefined') return
        let height = node.clientHeight
        const observer = new ResizeObserver(() => {
            const near = node.scrollHeight - node.scrollTop - height < STICK_PX
            height = node.clientHeight
            if (near) node.scrollTop = node.scrollHeight
        })
        observer.observe(node)
        return () => observer.disconnect()
    })

    // Una foto toma su tamaño al cargar: si se estaba al final, ahí se queda.
    const followLoadedImage = (event: Event) => {
        const node = scroller
        if (!node) return
        const grown = (event.target as HTMLElement).offsetHeight
        if (node.scrollHeight - grown - node.scrollTop - node.clientHeight < STICK_PX) {
            node.scrollTop = node.scrollHeight
        }
        reportSeen()
    }

    const goToLatest = () => {
        const node = scroller
        if (!node) return
        const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        if (node.scrollTo)
            node.scrollTo({ top: node.scrollHeight, behavior: calm ? 'auto' : 'smooth' })
        else node.scrollTop = node.scrollHeight
    }
</script>

<div class="relative flex min-h-0 flex-1 flex-col">
    <div
        bind:this={scroller}
        onloadcapture={followLoadedImage}
        onscroll={() => {
            reportSeen()
            loadOlderIfClose()
        }}
        role="log"
        aria-label="Conversación con {name}"
        class="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-1 pb-3 pt-2 [overflow-anchor:none]"
    >
        <div class="mx-auto flex min-h-full max-w-[860px] flex-col justify-end">
            {#if isLoading}
                <Loader2
                    aria-label="Cargando mensajes"
                    size={20}
                    class="m-auto animate-spin text-muted-foreground"
                />
            {:else if isError && bubbles.length === 0}
                <div class="m-auto text-center">
                    <p class="text-[13px] text-muted-foreground">
                        No se pudieron cargar los mensajes.
                    </p>
                    <button
                        type="button"
                        onclick={onReload}
                        class="mt-2 text-[13px] font-semibold text-primary"
                    >
                        Reintentar
                    </button>
                </div>
            {:else if bubbles.length === 0}
                <p
                    class="m-auto max-w-[40ch] px-4 text-center text-[13px] leading-relaxed text-muted-foreground"
                >
                    Aún no se han escrito. Lo que envíes aquí solo lo ven {name} y tú, y se borra a los
                    {TEAM_RETENTION_DAYS} días.
                </p>
            {:else}
                {#if hasOlder}
                    <div
                        class="flex h-10 shrink-0 items-center justify-center gap-2 text-[12px] text-muted-foreground"
                    >
                        {#if loadingOlder}
                            <p role="status" class="flex items-center gap-2">
                                <Loader2 size={16} class="animate-spin" />
                                Cargando mensajes anteriores…
                            </p>
                        {:else if olderFailed}
                            <p role="alert">
                                No se pudieron cargar los anteriores.
                                <button
                                    type="button"
                                    onclick={onLoadOlder}
                                    class="font-semibold text-primary"
                                >
                                    Reintentar
                                </button>
                            </p>
                        {/if}
                    </div>
                {:else}
                    <p class="pt-2 text-center text-[11.5px] text-muted-foreground">
                        No hay más mensajes
                    </p>
                    {@render intro?.()}
                {/if}
                {#each items as item (item.key)}
                    {#if item.type === 'day'}
                        <p
                            class="mb-1 mt-4 self-center text-[11px] font-semibold text-muted-foreground"
                        >
                            {item.label}
                        </p>
                    {:else}
                        <MessageBubble
                            bubble={item.bubble}
                            groupStart={item.groupStart}
                            groupEnd={item.groupEnd}
                            {onRetry}
                            {onActions}
                            {onOpenImage}
                            {onOpenDocument}
                            {onOpenThread}
                            highlighted={highlighted === item.bubble.id}
                        />
                    {/if}
                {/each}
            {/if}
        </div>
    </div>
    {#if unseen > 0}
        <button
            type="button"
            onclick={goToLatest}
            aria-label="{unseen === 1
                ? '1 mensaje nuevo'
                : `${unseen} mensajes nuevos`}. Ir a los recientes"
            class="absolute bottom-3 right-4 flex h-10 items-center gap-1.5 rounded-full bg-card pl-1.5 pr-2.5 text-primary shadow-lg ring-1 ring-border active:scale-[0.96]"
        >
            <span
                class="flex h-7 min-w-7 items-center justify-center rounded-full bg-primary px-1.5 text-[12px] font-bold tabular-nums text-primary-foreground"
            >
                {unseen > 99 ? '99+' : unseen}
            </span>
            <ChevronDown size={16} strokeWidth={2.5} />
        </button>
    {/if}
</div>
