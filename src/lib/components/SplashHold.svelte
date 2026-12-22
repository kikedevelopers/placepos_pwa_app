<!-- "Aún no hay nada que mostrar": mientras esté montado, se ve la pantalla de arranque. -->
<script lang="ts">
    import { untrack } from 'svelte'
    import { splash } from '$lib/stores/splash.svelte'

    $effect(() => untrack(() => splash.hold()))
</script>
