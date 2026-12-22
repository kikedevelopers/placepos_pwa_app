<script lang="ts">
    // Recorta el medio del nombre: la extensión nunca se pierde.
    let { name }: { name: string } = $props()
    const dot = $derived(name.lastIndexOf('.'))
</script>

<span title={name} class="flex min-w-0 text-[13px] font-semibold">
    <span class="truncate">{dot > 0 ? name.slice(0, dot) : name}</span>
    {#if dot > 0}<span class="shrink-0">{name.slice(dot)}</span>{/if}
</span>
