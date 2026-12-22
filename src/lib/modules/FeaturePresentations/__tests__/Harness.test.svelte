<script lang="ts">
    import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query'
    import FeaturePresentationHost from '../components/FeaturePresentationHost.svelte'

    let { client }: { client: QueryClient } = $props()
</script>

<QueryClientProvider {client}>
    <FeaturePresentationHost />
</QueryClientProvider>
