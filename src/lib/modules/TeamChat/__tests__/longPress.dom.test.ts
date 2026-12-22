import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { longPress } from '../hooks/longPress'

const pointer = (type: string, x = 0, button = 0) =>
    new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, button })

describe('longPress', () => {
    let node: HTMLButtonElement
    let onPress: ReturnType<typeof vi.fn<() => void>>
    let action: ReturnType<typeof longPress>

    beforeEach(() => {
        vi.useFakeTimers()
        node = document.createElement('button')
        onPress = vi.fn<() => void>()
        action = longPress(node, onPress)
    })
    afterEach(() => {
        action.destroy()
        vi.useRealTimers()
    })

    it('dispara al mantener y se traga el toque que sigue', () => {
        const tap = vi.fn()
        node.addEventListener('click', tap)
        node.dispatchEvent(pointer('pointerdown'))
        vi.advanceTimersByTime(500)
        node.dispatchEvent(pointer('pointerup'))
        node.click()

        expect(onPress).toHaveBeenCalledTimes(1)
        expect(tap).not.toHaveBeenCalled()
        node.click()
        expect(tap).toHaveBeenCalledTimes(1)
    })

    it.each([
        ['un toque corto', () => node.dispatchEvent(pointer('pointerup'))],
        ['arrastrar (desplazar la lista)', () => node.dispatchEvent(pointer('pointermove', 40))],
        ['un gesto cancelado', () => node.dispatchEvent(pointer('pointercancel'))]
    ])('%s no lo dispara', (_name, interrupt) => {
        node.dispatchEvent(pointer('pointerdown'))
        interrupt()
        vi.advanceTimersByTime(600)
        expect(onPress).not.toHaveBeenCalled()
    })

    it('el clic derecho lo dispara una sola vez, aun con la pulsación en curso', () => {
        node.dispatchEvent(pointer('pointerdown'))
        node.dispatchEvent(pointer('contextmenu'))
        vi.advanceTimersByTime(600)
        expect(onPress).toHaveBeenCalledTimes(1)
    })

    it('sin opciones deja el menú del sistema', () => {
        action.update(undefined)
        const event = pointer('contextmenu')
        node.dispatchEvent(event)
        node.dispatchEvent(pointer('pointerdown'))
        vi.advanceTimersByTime(600)
        expect(event.defaultPrevented).toBe(false)
        expect(onPress).not.toHaveBeenCalled()
    })
})
