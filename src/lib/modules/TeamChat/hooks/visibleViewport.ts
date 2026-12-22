/**
 * Ajusta un contenedor fijo a lo que de verdad se ve. En iOS el teclado no
 * encoge la página: la desplaza, y el encabezado del chat se iría de la pantalla.
 */
export function visibleViewport(node: HTMLElement) {
    const viewport = typeof window === 'undefined' ? null : window.visualViewport
    if (!viewport) return
    const fit = (): void => {
        node.style.height = `${viewport.height}px`
        node.style.transform = `translateY(${viewport.offsetTop}px)`
    }
    // Sin teclado no se toca: un `transform` atraparía los `fixed` de adentro.
    const apply = (): void => {
        if (window.innerHeight - viewport.height > 80) fit()
        else {
            node.style.height = ''
            node.style.transform = ''
        }
    }
    apply()
    viewport.addEventListener('resize', apply)
    viewport.addEventListener('scroll', apply)
    return {
        destroy() {
            viewport.removeEventListener('resize', apply)
            viewport.removeEventListener('scroll', apply)
        }
    }
}
