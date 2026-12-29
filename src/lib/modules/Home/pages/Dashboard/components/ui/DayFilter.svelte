<script lang="ts">
    import { ChevronLeft, ChevronRight, RotateCcw } from '@lucide/svelte'
    import {
        MIN_DAY,
        dayLabel,
        resolveSelection,
        shiftDay,
        todayKey,
        type DaySelection
    } from '../../utils/dayFilter'

    interface Props {
        selected: DaySelection
        onChange: (next: DaySelection) => void
        /** Distingue los controles de cada tarjeta para lectores de pantalla. */
        context: string
    }
    let { selected, onChange, context }: Props = $props()

    const isToday = $derived(selected === null)
    // Reloj propio: con la app abierta pasada la medianoche, el calendario y la
    // etiqueta "Ayer" deben correr con el día.
    let today = $state(todayKey())
    $effect(() => {
        const refresh = () => (today = todayKey())
        const timer = setInterval(refresh, 30_000)
        document.addEventListener('visibilitychange', refresh)
        return () => {
            clearInterval(timer)
            document.removeEventListener('visibilitychange', refresh)
        }
    })
    const label = $derived(dayLabel(selected, today))

    const step = (delta: number) => {
        const now = todayKey()
        onChange(resolveSelection(shiftDay(selected ?? now, delta), now, selected))
    }

    const pick = (event: Event) => {
        const input = event.currentTarget as HTMLInputElement
        const now = todayKey()
        const next = resolveSelection(input.value, now, selected)
        onChange(next)
        // iOS ignora `max` y "Borrar" lo deja vacío: el campo vuelve a hoy.
        if (input.value === '' || input.value > now) input.value = now
    }

    // Lo que quedó a medias o fuera de rango se corrige al salir del campo.
    const sync = (event: Event) => {
        ;(event.currentTarget as HTMLInputElement).value = selected ?? today
    }

    // En escritorio el calendario solo abre desde el icono nativo (aquí oculto).
    const openPicker = (event: Event) => {
        try {
            ;(event.currentTarget as HTMLInputElement).showPicker?.()
        } catch {
            // Sin gesto de usuario o ya abierto: queda la edición nativa.
        }
    }

    // Se ve de 28px, pero el área táctil (after) es mayor.
    const ARROW =
        "relative flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-[transform,opacity] duration-150 ease-out-strong after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:scale-[0.97] disabled:opacity-30 disabled:active:scale-100"
</script>

<!-- Sin animación al cambiar de día: se pulsa muchas veces seguidas. -->
<div class="flex items-center gap-1">
    {#if !isToday}
        <button type="button" class="{ARROW} !text-primary" aria-label={`Volver a hoy en ${context}`} onclick={() => onChange(null)}>
            <RotateCcw size={13} strokeWidth={2} />
        </button>
    {/if}
    <div role="group" aria-label={`Fecha de ${context}`} class="inline-flex items-center rounded-full bg-muted/60">
        <button
            type="button"
            class={ARROW}
            aria-label={`Día anterior de ${context}`}
            disabled={selected === MIN_DAY}
            onclick={() => step(-1)}
        >
            <ChevronLeft size={14} strokeWidth={2} />
        </button>
        <label
            class="relative flex h-7 min-w-[2.75rem] cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-1 text-[12px] font-medium tabular-nums focus-within:ring-2 focus-within:ring-primary/50 {isToday
                ? 'text-muted-foreground'
                : 'text-primary'}"
        >
            <span aria-live="polite">{label}</span>
            <input
                type="date"
                class="absolute inset-0 h-full w-full cursor-pointer text-[16px] opacity-0"
                aria-label={`Elegir fecha de ${context}`}
                min={MIN_DAY}
                max={today}
                value={selected ?? today}
                onclick={openPicker}
                onchange={pick}
                onblur={sync}
            />
        </label>
        <button
            type="button"
            class={ARROW}
            aria-label={`Día siguiente de ${context}`}
            disabled={isToday}
            onclick={() => step(1)}
        >
            <ChevronRight size={14} strokeWidth={2} />
        </button>
    </div>
</div>
