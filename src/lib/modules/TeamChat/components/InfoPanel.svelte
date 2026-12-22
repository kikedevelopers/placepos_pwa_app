<script lang="ts">
    import { untrack } from 'svelte'
    import { fromStore } from 'svelte/store'
    import { createInfiniteQuery } from '@tanstack/svelte-query'
    import { Download, Loader2, X } from '@lucide/svelte'
    import { getTeamSharedFiles } from '$lib/api/requests/teamChat'
    import type { TeamContact } from '$lib/api/requests/teamChat/types'
    import { env } from '$lib/constants/env'
    import { formatFileSize, resolveImageSrc } from '$lib/utils/productImage'
    import { TEAM_RETENTION_DAYS } from '../constants'
    import { TEAM_CHAT_KEYS } from '../hooks/keys'
    import { presenceLabel } from '../utils/teamChat'
    import { splitShared } from '../utils/search'
    import { listTimeLabel } from '../utils/dates'
    import FileName from './FileName.svelte'
    import FileTile from './FileTile.svelte'
    import MemberAvatar from './MemberAvatar.svelte'

    // Ficha de la persona y todo lo que se han compartido.
    interface Props {
        contact: TeamContact
        onClose: () => void
        onOpenImage: (image: { src: string; alt: string }) => void
    }
    let { contact, onClose, onOpenImage }: Props = $props()

    const peerId = untrack(() => contact.user_id)
    const shared = fromStore(
        createInfiniteQuery({
            queryKey: TEAM_CHAT_KEYS.files(peerId),
            queryFn: ({ pageParam }) => getTeamSharedFiles(peerId, pageParam),
            initialPageParam: null as number | null,
            getNextPageParam: (last) => (last.has_more ? last.files.at(-1)?.id : undefined)
        })
    )
    const split = $derived(splitShared(shared.current.data?.pages.flatMap((p) => p.files) ?? []))
    const empty = $derived(split.photos.length === 0 && split.documents.length === 0)
    const srcOf = (url: string) => resolveImageSrc(url, env.apiBaseUrl) ?? ''
</script>

<aside
    aria-label="Información de {contact.name}"
    class="absolute inset-0 z-30 flex flex-col bg-background xl:static xl:w-[300px] xl:shrink-0 xl:border-l xl:border-border/60"
>
    <div
        class="flex shrink-0 items-center justify-end px-3 pb-1"
        style="padding-top:calc(var(--app-safe-top) + 8px)"
    >
        <button
            type="button"
            onclick={onClose}
            aria-label="Cerrar información"
            class="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
        >
            <X size={18} />
        </button>
    </div>
    <div
        class="min-h-0 flex-1 overflow-y-auto px-4"
        style="padding-bottom:max(env(safe-area-inset-bottom), 20px)"
    >
        <div class="flex flex-col items-center text-center">
            <MemberAvatar name={contact.name} online={contact.is_online} size="lg" />
            <p class="mt-3 text-[17px] font-semibold leading-6">{contact.name}</p>
            <p
                class="text-[12px] {contact.is_online
                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                    : 'text-muted-foreground'}"
            >
                {presenceLabel(contact)}
            </p>
        </div>

        <dl
            class="mt-5 divide-y divide-border rounded-2xl bg-card text-[13px] ring-1 ring-border/70"
        >
            <div class="flex items-baseline justify-between gap-3 px-3 py-2.5">
                <dt class="text-muted-foreground">Rol</dt>
                <dd class="truncate font-medium">{contact.role_label}</dd>
            </div>
            <div class="flex items-baseline justify-between gap-3 px-3 py-2.5">
                <dt class="text-muted-foreground">Sucursal</dt>
                <dd class="truncate font-medium">{contact.company_name}</dd>
            </div>
        </dl>

        {#if shared.current.isLoading}
            <div class="mt-8 flex justify-center">
                <Loader2
                    aria-label="Cargando archivos"
                    size={16}
                    class="animate-spin text-muted-foreground"
                />
            </div>
        {:else if shared.current.isError && empty}
            <p role="alert" class="mt-6 text-center text-[12.5px] text-muted-foreground">
                No se pudieron cargar los archivos.
                <button
                    type="button"
                    onclick={() => shared.current.refetch()}
                    class="font-semibold text-primary"
                >
                    Reintentar
                </button>
            </p>
        {:else if empty}
            <p class="mt-6 text-center text-[12.5px] leading-relaxed text-muted-foreground">
                Las fotos y archivos que se envíen aparecerán aquí.
            </p>
        {:else}
            {#if split.photos.length > 0}
                <section class="mt-6">
                    <h3 class="mb-2 text-[13px] font-semibold">Fotos</h3>
                    <ul class="grid grid-cols-3 gap-0.5 overflow-hidden rounded-xl">
                        {#each split.photos as message (message.id)}
                            {@const file = message.attachment!}
                            <li class="aspect-square">
                                <button
                                    type="button"
                                    onclick={() =>
                                        onOpenImage({ src: srcOf(file.url), alt: file.name })}
                                    aria-label="Ampliar {file.name}"
                                    class="h-full w-full overflow-hidden bg-muted"
                                >
                                    <img
                                        src={srcOf(file.url)}
                                        alt=""
                                        loading="lazy"
                                        class="h-full w-full object-cover"
                                    />
                                </button>
                            </li>
                        {/each}
                    </ul>
                </section>
            {/if}
            {#if split.documents.length > 0}
                <section class="mt-6">
                    <h3 class="mb-2 text-[13px] font-semibold">Archivos</h3>
                    <ul class="divide-y divide-border rounded-2xl bg-card ring-1 ring-border/70">
                        {#each split.documents as message (message.id)}
                            {@const file = message.attachment!}
                            <li>
                                <a
                                    href={srcOf(file.url)}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label="Descargar {file.name}"
                                    class="flex items-center gap-2.5 px-3 py-2.5 active:bg-muted"
                                >
                                    <FileTile name={file.name} />
                                    <span class="min-w-0 flex-1">
                                        <FileName name={file.name} />
                                        <span
                                            class="block text-[11px] tabular-nums text-muted-foreground"
                                        >
                                            {formatFileSize(file.size)} · {listTimeLabel(
                                                message.created_at
                                            )}
                                        </span>
                                    </span>
                                    <Download size={14} class="shrink-0 text-muted-foreground" />
                                </a>
                            </li>
                        {/each}
                    </ul>
                </section>
            {/if}
            {#if shared.current.hasNextPage}
                <button
                    type="button"
                    onclick={() => shared.current.fetchNextPage()}
                    disabled={shared.current.isFetchingNextPage}
                    class="mt-4 w-full py-2 text-[13px] font-semibold text-primary disabled:opacity-60"
                >
                    {shared.current.isFetchingNextPage ? 'Cargando…' : 'Ver más'}
                </button>
            {/if}
        {/if}
        <p class="mt-6 text-center text-[11px] text-muted-foreground">
            Todo se borra a los {TEAM_RETENTION_DAYS} días.
        </p>
    </div>
</aside>
