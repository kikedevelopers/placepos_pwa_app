<script lang="ts">
    import DashCard from './DashCard.svelte'
    import CardStatus from './CardStatus.svelte'

    interface Props {
        title: string
        status: 'loading' | 'error'
        message?: string
        rows?: number
        onRetry?: () => unknown
    }
    let { title, status, message, rows, onRetry }: Props = $props()
</script>

<DashCard {title}>
    <CardStatus {title} {status} {message} {rows} {onRetry} />
</DashCard>
