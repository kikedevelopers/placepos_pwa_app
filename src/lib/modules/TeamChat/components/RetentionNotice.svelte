<script lang="ts">
    import { Clock3, Paperclip } from '@lucide/svelte'
    import { TEAM_RETENTION_DAYS } from '../constants'

    // Se muestra una vez por persona, antes de su primer chat.
    let {
        onAccept,
        onBack,
        saving,
        failed
    }: { onAccept: () => void; onBack: () => void; saving: boolean; failed: boolean } = $props()
</script>

<div class="flex h-full items-center justify-center px-6">
    <section
        aria-labelledby="team-retention-title"
        class="w-full max-w-[440px] rounded-[28px] bg-card p-7 shadow-xl ring-1 ring-border"
    >
        <h1 id="team-retention-title" class="text-[20px] font-semibold tracking-[-0.02em]">
            Antes de empezar a chatear
        </h1>
        <ul class="mt-5 space-y-4 text-[13.5px] leading-relaxed text-muted-foreground">
            <li class="flex gap-3">
                <Clock3 size={20} class="mt-0.5 shrink-0 text-primary" />
                <p>
                    <strong class="font-semibold text-foreground"
                        >Los mensajes viven {TEAM_RETENTION_DAYS} días.</strong
                    >
                    Después se borran definitivamente, junto con sus fotos y archivos. Descarga a tiempo
                    lo que quieras conservar.
                </p>
            </li>
            <li class="flex gap-3">
                <Paperclip size={20} class="mt-0.5 shrink-0 text-primary" />
                <p>
                    Puedes enviar fotos, PDF y Excel de hasta 4 MB cada uno. No se admiten videos.
                </p>
            </li>
        </ul>
        {#if failed}
            <p role="alert" class="mt-4 text-[12.5px] font-medium text-destructive">
                No se pudo guardar. Revisa la conexión e inténtalo de nuevo.
            </p>
        {/if}
        <button
            type="button"
            onclick={onAccept}
            disabled={saving}
            class="mt-6 h-11 w-full rounded-full bg-primary text-[14px] font-semibold text-primary-foreground disabled:opacity-60"
        >
            {saving ? 'Guardando…' : 'Entendido'}
        </button>
        <button
            type="button"
            onclick={onBack}
            class="mt-2 h-10 w-full text-[13px] font-semibold text-muted-foreground"
        >
            Ahora no
        </button>
    </section>
</div>
