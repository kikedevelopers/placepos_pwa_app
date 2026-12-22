<script lang="ts">
    import type { Component } from 'svelte'
    import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query'

    let { client, component }: { client: QueryClient; component: Component } = $props()
    const View = $derived(component)
</script>

<QueryClientProvider {client}>
    <View />
</QueryClientProvider>
