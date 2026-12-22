<script lang="ts">
    import { untrack } from 'svelte'
    import { fromStore } from 'svelte/store'
    import { goto } from '$app/navigation'
    import { createQuery } from '@tanstack/svelte-query'
    import { Play, Volume2, VolumeX, X } from '@lucide/svelte'
    import { portal } from '$lib/actions/portal'
    import {
        getSeenPresentations,
        markPresentationSeen
    } from '$lib/api/requests/featurePresentations'
    import { useProfile } from '$lib/hooks/useProfile'
    import { isSeenLocally, markSeenLocally } from '../localSeen'
    import { PRESENTATIONS } from '../presentations'

    /**
     * Presentación en video de una función nueva. Solo para el dueño y una sola
     * vez: cerrarla por cualquier botón la da por vista aquí y en el escritorio.
     */
    const profileQuery = fromStore(useProfile())
    const profile = $derived(profileQuery.current.data?.payload?.user_profile)
    const userId = $derived(profile?.type === 'owner' ? Number(profile.id) : null)

    const seenQuery = fromStore(
        createQuery({
            queryKey: ['feature-presentations'],
            queryFn: getSeenPresentations,
            staleTime: Infinity,
            gcTime: 0,
            retry: 1,
            // Solo la consulta el dueño; se activa abajo, con el perfil resuelto.
            enabled: false
        })
    )
    let requestedFor: number | null = null
    let seen = $state<{ user_id: number; keys: string[] } | null>(null)
    let closed = $state(false)
    let muted = $state(false)
    /** Qué le falta al usuario tocar: activar el sonido o iniciar el video. */
    let prompt = $state<'none' | 'sound' | 'play'>('none')
    let video = $state<HTMLVideoElement | null>(null)

    function setMuted(value: boolean) {
        muted = value
        if (video) video.muted = value
    }

    // Arranca solo y CON sonido. Si el teléfono no lo permite sin un toque,
    // arranca igual en silencio y pide ese toque a la vista.
    async function autoplay() {
        prompt = 'none'
        setMuted(false)
        try {
            await video?.play()
        } catch {
            setMuted(true)
            try {
                await video?.play()
                prompt = 'sound'
            } catch {
                // Ni en silencio (p. ej. ahorro de batería): queda el botón.
                prompt = 'play'
            }
        }
    }

    // El toque del usuario: desde el principio y con sonido.
    function playWithSound() {
        prompt = 'none'
        setMuted(false)
        if (!video) return
        video.currentTime = 0
        video.play()?.catch(() => (prompt = 'play'))
    }

    $effect(() => {
        if (video) untrack(autoplay)
    })

    $effect(() => {
        const id = userId
        if (id === null || requestedFor === id) return
        requestedFor = id
        closed = false
        seenQuery.current.refetch().then(({ data, isError }) => {
            // Sin respuesta del servidor no se muestra nada: podría haberla visto
            // ya en el computador.
            if (isError || !data || requestedFor !== id) return
            seen = { user_id: id, keys: data }
            for (const { key } of PRESENTATIONS) {
                if (!data.includes(key) && isSeenLocally(id, key)) {
                    markPresentationSeen(key).catch(() => undefined)
                }
            }
        })
    })

    const presentation = $derived.by(() => {
        if (userId === null || closed || seen?.user_id !== userId) return null
        const { keys } = seen
        return (
            PRESENTATIONS.find((p) => !keys.includes(p.key) && !isSeenLocally(userId, p.key)) ?? null
        )
    })

    // Tras cerrar una, la siguiente espera a que se vuelva a abrir la app.
    function close() {
        if (userId === null || !presentation) return
        const { key } = presentation
        markSeenLocally(userId, key)
        closed = true
        markPresentationSeen(key).catch(() => undefined)
    }

    function openFeature() {
        const path = presentation?.action.path
        close()
        if (path) goto(path)
    }
</script>

{#if presentation}
    <!-- Pantalla completa del mismo color de fondo que el video: sin bordes. -->
    <div
        use:portal
        class="fixed inset-0 z-[60] flex flex-col bg-[#161240] pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+14px)] motion-safe:animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-label={presentation.title}
    >
        <div class="flex shrink-0 items-center justify-between px-4 py-2.5 text-white">
            <h2 class="text-[17px] font-semibold tracking-[-0.02em]">{presentation.title}</h2>
            <button
                type="button"
                aria-label="Cerrar"
                class="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"
                onclick={close}
            >
                <X class="h-5 w-5" />
            </button>
        </div>

        <div class="relative min-h-0 flex-1">
            <!-- El video no tiene voz: el texto ya va en pantalla. -->
            <!-- svelte-ignore a11y_media_has_caption -->
            <video
                data-testid="feature-presentation-video"
                src={presentation.video}
                class="h-full w-full object-contain"
                bind:this={video}
                playsinline
                preload="auto"
                bind:muted
            ></video>
            {#if prompt !== 'none'}
                <button
                    type="button"
                    class="absolute inset-0 flex flex-col items-center justify-center gap-3 {prompt ===
                    'play'
                        ? 'bg-black/35'
                        : ''}"
                    onclick={playWithSound}
                >
                    <span
                        class="flex items-center gap-2.5 rounded-full bg-white px-6 py-4 text-[16px] font-semibold text-[#221a66] shadow-2xl motion-safe:animate-pulse"
                    >
                        {#if prompt === 'play'}
                            <Play class="h-5 w-5" fill="currentColor" /> Reproducir
                        {:else}
                            <Volume2 class="h-5 w-5" /> Toca para escuchar
                        {/if}
                    </span>
                </button>
            {/if}
            <button
                type="button"
                class="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white"
                aria-label={muted ? 'Activar sonido' : 'Silenciar'}
                onclick={() => setMuted(!muted)}
            >
                {#if muted}<VolumeX class="h-5 w-5" />{:else}<Volume2 class="h-5 w-5" />{/if}
            </button>
        </div>

        <div class="flex shrink-0 gap-3 px-4 pt-3.5">
            <button
                type="button"
                class="h-12 flex-1 rounded-full bg-white/12 text-[15px] font-medium text-white"
                onclick={close}
            >
                Más tarde
            </button>
            <button
                type="button"
                class="h-12 flex-1 rounded-full bg-white text-[15px] font-semibold text-[#221a66] active:scale-[0.97]"
                onclick={openFeature}
            >
                {presentation.action.label}
            </button>
        </div>
    </div>
{/if}
