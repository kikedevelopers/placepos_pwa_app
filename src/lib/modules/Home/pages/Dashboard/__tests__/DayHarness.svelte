<script lang="ts">
    import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
    import DaySummaryCard from '../components/DaySummaryCard.svelte'
    import BranchesSummaryCard from '../components/BranchesSummaryCard.svelte'

    let { card }: { card: 'day' | 'branches' } = $props()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
</script>

<QueryClientProvider {client}>
    {#if card === 'day'}<DaySummaryCard />{:else}<BranchesSummaryCard />{/if}
</QueryClientProvider>
