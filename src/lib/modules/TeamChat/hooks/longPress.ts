/**
 * Mantener presionado (o clic derecho) para las opciones de un mensaje: en el
 * teléfono no hay "pasar el cursor". El toque que sigue a la pulsación larga se
 * descarta para que no abra además la foto o la factura.
 */
const HOLD_MS = 450
const SLOP_PX = 10

export function longPress(node: HTMLElement, onPress: (() => void) | undefined) {
    let handler = onPress
    let timer: ReturnType<typeof setTimeout> | undefined
    let start = { x: 0, y: 0 }
    let fired = false

    const cancel = (): void => clearTimeout(timer)
    const fire = (): void => {
        cancel()
        if (fired || !handler) return
        fired = true
        navigator.vibrate?.(10)
        handler()
    }
    const down = (event: PointerEvent): void => {
        fired = false
        if (!handler || event.button !== 0) return
        start = { x: event.clientX, y: event.clientY }
        timer = setTimeout(fire, HOLD_MS)
    }
    const move = (event: PointerEvent): void => {
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP_PX) cancel()
    }
    const menu = (event: Event): void => {
        if (!handler) return
        event.preventDefault()
        fire()
    }
    const click = (event: Event): void => {
        if (!fired) return
        fired = false
        event.preventDefault()
        event.stopPropagation()
    }

    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', cancel)
    node.addEventListener('pointercancel', cancel)
    node.addEventListener('pointerleave', cancel)
    node.addEventListener('contextmenu', menu)
    node.addEventListener('click', click, true)
    return {
        update(next: (() => void) | undefined) {
            handler = next
        },
        destroy() {
            cancel()
            node.removeEventListener('pointerdown', down)
            node.removeEventListener('pointermove', move)
            node.removeEventListener('pointerup', cancel)
            node.removeEventListener('pointercancel', cancel)
            node.removeEventListener('pointerleave', cancel)
            node.removeEventListener('contextmenu', menu)
            node.removeEventListener('click', click, true)
        }
    }
}
