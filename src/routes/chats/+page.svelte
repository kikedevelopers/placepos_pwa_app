<script lang="ts">
    // Chats es una pantalla inmersiva (fuera de (app), sin header ni dock), como
    // /pos y /place. Los visores se montan aquí porque el chat abre facturas.
    import TeamChatView from '$lib/modules/TeamChat/views/TeamChatView.svelte'
    import { TicketViewerHost } from '$lib/components/TicketViewer'
    import { PurchaseViewerHost } from '$lib/components/PurchaseViewer'
    import ChargeHost from '$lib/components/ChargeHost.svelte'
    import { visibleViewport } from '$lib/modules/TeamChat/hooks/visibleViewport'
</script>

<div class="fixed inset-x-0 top-0 h-[100dvh] overflow-hidden bg-background" use:visibleViewport>
    <TeamChatView />
</div>
<TicketViewerHost />
<PurchaseViewerHost />
<ChargeHost />
