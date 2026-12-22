/**
 * Cuándo se ve la pantalla de arranque. Varias partes pueden pedirla (sesión,
 * perfil) y la pantalla es una sola: así la animación no se reinicia al pasar
 * de una espera a la otra. Al abrir la app se ve al menos un momento, para que
 * la marca se lea completa (mismos tiempos que placepos).
 */
export const SPLASH_MIN_MS = 1500
export const SPLASH_MIN_MS_REDUCED = 1000

export class SplashState {
    private holds = $state(0)
    private launched = $state(false)

    get visible(): boolean {
        return !this.launched || this.holds > 0
    }

    /** Arranca el tiempo mínimo. Devuelve cómo cancelarlo. */
    launch(reducedMotion: boolean): () => void {
        const timer = setTimeout(
            () => (this.launched = true),
            reducedMotion ? SPLASH_MIN_MS_REDUCED : SPLASH_MIN_MS
        )
        return () => clearTimeout(timer)
    }

    /** Pide la pantalla; devuelve cómo soltarla. */
    hold(): () => void {
        this.holds += 1
        let held = true
        return () => {
            if (!held) return
            held = false
            // En el siguiente turno: si otro la pide en este mismo cambio de
            // pantalla, no alcanza a ocultarse y volver a empezar.
            queueMicrotask(() => (this.holds -= 1))
        }
    }
}

export const splash = new SplashState()
