<!--
 Pantalla de arranque: la MISMA de placepos (AppInitializer) y de la landing.
 Se monta una sola vez, en la raíz (ver stores/splash), para que la animación
 no se repita mientras se hidrata la sesión y se resuelve el perfil.
-->
<script lang="ts">
    import mark from '$lib/assets/splash/splash-mark.png'
    import wordmarkLight from '$lib/assets/splash/splash-wordmark-light.png'
    import wordmarkDark from '$lib/assets/splash/splash-wordmark-dark.png'
</script>

<div class="app-splash" role="status" aria-label="Iniciando PlacePos">
    <div class="app-splash-glow app-splash-glow-a"></div>
    <div class="app-splash-glow app-splash-glow-b"></div>
    <div class="app-splash-stage">
        <div class="app-splash-lockup">
            <span class="app-splash-mark">
                <img src={mark} alt="" />
                <span class="app-splash-shine"></span>
            </span>
            <span class="app-splash-word">
                <img class="app-splash-word-light" src={wordmarkLight} alt="PlacePos" />
                <img class="app-splash-word-dark" src={wordmarkDark} alt="" />
            </span>
        </div>
        <p class="app-splash-line">Vende. Cobra. Todo cuadra.</p>
        <span class="app-splash-bar"><span></span></span>
    </div>
</div>

<style>
    .app-splash {
        --ink: #0c0f30;
        --muted: #4a5078;
        --brand: #5435e8;
        --brand-2: #3a63e6;
        --paper: #f4f5fa;
        --ease: cubic-bezier(0.23, 1, 0.32, 1);
        position: fixed;
        inset: 0;
        z-index: 100;
        overflow: hidden;
        background: var(--paper);
        user-select: none;
        display: grid;
        place-items: center;
        pointer-events: auto;
        font-family: inherit;
    }
    :global(:root.dark) .app-splash {
        --ink: #f4f5fb;
        --muted: #a9afcc;
        --brand: #8c74ff;
        --brand-2: #6f8cff;
        --paper: #070816;
    }

    /* Luz de marca que respira detrás del logo. */
    .app-splash-glow {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 560px;
        height: 560px;
        border-radius: 50%;
        filter: blur(70px);
        opacity: 0;
        animation: splash-glow-in 1.2s var(--ease) 0.1s forwards;
    }
    .app-splash-glow-a {
        background: radial-gradient(circle, color-mix(in oklab, var(--brand) 45%, transparent), transparent 70%);
        translate: -62% -55%;
    }
    .app-splash-glow-b {
        background: radial-gradient(circle, color-mix(in oklab, var(--brand-2) 35%, transparent), transparent 70%);
        translate: -38% -45%;
        animation-delay: 0.25s;
    }

    .app-splash-stage {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 0 16px;
    }

    .app-splash-lockup {
        display: flex;
        align-items: center;
        gap: clamp(14px, 2.4vw, 22px);
    }
    .app-splash-mark {
        position: relative;
        display: inline-flex;
        width: clamp(64px, 11vw, 88px);
        height: clamp(64px, 11vw, 88px);
        border-radius: 24%;
        overflow: hidden;
        box-shadow: 0 22px 48px -20px color-mix(in oklab, var(--brand) 70%, transparent);
        opacity: 0;
        animation: splash-stamp 0.7s var(--ease) 0.15s forwards;
    }
    .app-splash-mark img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
    /* Destello que cruza el logo una vez, ya estampado. */
    .app-splash-shine {
        position: absolute;
        inset: 0;
        background: linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, 0.65) 50%, transparent 65%);
        translate: -120% 0;
        animation: splash-shine 0.9s var(--ease) 0.75s forwards;
    }

    .app-splash-word {
        display: inline-flex;
        height: clamp(52px, 9.6vw, 84px);
        clip-path: inset(-20% 100% -20% -10%);
        animation: splash-reveal 0.7s var(--ease) 0.45s forwards;
    }
    .app-splash-word img {
        height: 100%;
        width: auto;
    }
    .app-splash-word-dark,
    :global(:root.dark) .app-splash-word-light {
        display: none;
    }
    :global(:root.dark) .app-splash-word-dark {
        display: block;
    }

    .app-splash-line {
        margin: 18px 0 0;
        font-family: inherit;
        font-size: clamp(0.95rem, 2.4vw, 1.1rem);
        font-weight: 500;
        color: var(--muted);
        opacity: 0;
        filter: blur(6px);
        animation: splash-fade 0.6s var(--ease) 0.9s forwards;
    }

    .app-splash-bar {
        position: relative;
        display: block;
        width: 120px;
        height: 2px;
        margin-top: 26px;
        border-radius: 2px;
        overflow: hidden;
        background: color-mix(in oklab, var(--ink) 10%, transparent);
        opacity: 0;
        animation: splash-fade 0.4s var(--ease) 1s forwards;
    }
    .app-splash-bar span {
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, var(--brand), var(--brand-2));
        transform-origin: left;
        transform: scaleX(0);
        animation: splash-progress 1.4s cubic-bezier(0.65, 0, 0.35, 1) 1s forwards;
    }

    @keyframes splash-stamp {
        from {
            opacity: 0;
            transform: scale(1.35);
            filter: blur(10px);
        }
        to {
            opacity: 1;
            transform: scale(1);
            filter: blur(0);
        }
    }
    @keyframes splash-shine {
        to {
            translate: 120% 0;
        }
    }
    @keyframes splash-reveal {
        to {
            clip-path: inset(-20% -15% -20% -10%);
        }
    }
    @keyframes splash-fade {
        to {
            opacity: 1;
            filter: blur(0);
        }
    }
    @keyframes splash-glow-in {
        to {
            opacity: 1;
        }
    }
    @keyframes splash-progress {
        to {
            transform: scaleX(1);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .app-splash-mark,
        .app-splash-word,
        .app-splash-line,
        .app-splash-bar,
        .app-splash-glow,
        .app-splash-shine,
        .app-splash-bar span {
            animation: none;
            opacity: 1;
            filter: none;
            transform: none;
            clip-path: none;
        }
        .app-splash-shine {
            display: none;
        }
    }
</style>
