<script lang="ts">
    import { BellRing, LoaderCircle, Share, X } from '@lucide/svelte'
    import { portal } from '$lib/actions/portal'
    import { pushStore } from '$lib/push/pushStore.svelte'
    import { PUSH_COPY, type PushAvailability } from '$lib/push/availability'
    import { isPushPromptSnoozed, snoozePushPrompt } from '../utils/pushPrompt'

    /**
     * Pide activar las notificaciones a quien aún no las tiene en este
     * dispositivo. "Más tarde" la esconde unos días.
     */
    let closed = $state(isPushPromptSnoozed())

    $effect(() => {
        void pushStore.refresh()
    })

    // Con el resto de estados no hay nada que la persona pueda hacer (o ya está).
    const ASKABLE: PushAvailability[] = ['default', 'denied', 'needs-install']
    const availability = $derived(pushStore.availability)
    const visible = $derived(!closed && ASKABLE.includes(availability))

    function later() {
        snoozePushPrompt()
        closed = true
    }
</script>

{#if visible}
    <section
        use:portal
        aria-label="Activar notificaciones"
        class="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-[45] mx-auto max-w-md overflow-hidden rounded-[24px] bg-[linear-gradient(150deg,#1d2552_0%,#121833_55%,#0b0f22_100%)] p-5 text-white shadow-[0_28px_56px_-20px_rgba(8,11,30,0.7)] ring-1 ring-inset ring-white/10 motion-safe:animate-slide-up"
    >
        <span
            aria-hidden="true"
            class="pointer-events-none absolute -left-10 -top-12 h-32 w-32 rounded-full bg-indigo-500/30 blur-3xl"
        ></span>
        <button
            type="button"
            aria-label="Cerrar"
            class="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-white/55"
            onclick={later}
        >
            <X size={17} />
        </button>
        <span
            class="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(145deg,#6d7cff,#3b82f6)] shadow-[0_8px_18px_-8px_rgba(99,102,241,0.9)]"
        >
            <BellRing size={20} />
        </span>
        <h2 class="relative mt-3.5 text-[16px] font-semibold tracking-[-0.015em]">
            {PUSH_COPY[availability].title}
        </h2>
        <p class="relative mt-1 text-[13px] leading-snug text-white/65">{PUSH_COPY[availability].message}</p>
        {#if availability === 'needs-install'}
            <p class="relative mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-indigo-200">
                <Share size={14} /> Compartir → Agregar a inicio
            </p>
        {/if}
        {#if pushStore.error}
            <p role="alert" class="relative mt-2 text-[12.5px] text-rose-300">{pushStore.error}</p>
        {/if}
        <div class="relative mt-4 flex gap-2">
            {#if availability === 'default'}
                <button
                    type="button"
                    class="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-white text-[14px] font-semibold text-[#161d45] active:scale-[0.98] disabled:opacity-60"
                    disabled={pushStore.busy}
                    onclick={() => void pushStore.enable()}
                >
                    {#if pushStore.busy}<LoaderCircle size={15} class="animate-spin" />{/if}
                    Activar avisos
                </button>
            {/if}
            <button
                type="button"
                class="h-11 rounded-xl px-5 text-[14px] font-medium text-white/80 ring-1 ring-inset ring-white/15 {availability ===
                'default'
                    ? ''
                    : 'flex-1'}"
                onclick={later}
            >
                {availability === 'default' ? 'Más tarde' : 'Entendido'}
            </button>
        </div>
    </section>
{/if}
