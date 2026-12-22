import { ClipboardList, HandCoins, Receipt, ShoppingBag } from '@lucide/svelte'
import type { TeamDocumentKind } from '$lib/api/requests/teamChat/types'
import type { IconComponent } from '$lib/types/icon'
import { documentDateLabel } from './dates'

export const SHARE_KINDS: TeamDocumentKind[] = ['SALE', 'ORDER', 'CREDIT', 'PURCHASE']

interface KindMeta {
    label: string
    action: string
    title: string
    /** Quién está del otro lado de la factura. */
    party: string
    icon: IconComponent
    /** Fondo suave + texto, para el ícono. */
    tone: string
    /** Color del ícono y el rótulo en la tarjeta del chat, y el fondo suave del ícono. */
    accent: string
    tint: string
}

export const DOCUMENT_KINDS: Record<TeamDocumentKind, KindMeta> = {
    SALE: {
        label: 'Venta',
        action: 'Compartir Venta',
        title: 'ventas',
        party: 'Cliente',
        icon: Receipt,
        tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        accent: 'text-emerald-700 dark:text-emerald-400',
        tint: 'bg-emerald-500/10'
    },
    ORDER: {
        label: 'Pedido',
        action: 'Compartir Pedido',
        title: 'pedidos',
        party: 'Cliente',
        icon: ClipboardList,
        tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
        accent: 'text-amber-700 dark:text-amber-400',
        tint: 'bg-amber-500/10'
    },
    CREDIT: {
        label: 'Crédito',
        action: 'Compartir Créditos',
        title: 'créditos',
        party: 'Cliente',
        icon: HandCoins,
        tone: 'bg-rose-500/15 text-rose-700 dark:text-rose-400',
        accent: 'text-rose-700 dark:text-rose-400',
        tint: 'bg-rose-500/10'
    },
    PURCHASE: {
        label: 'Compra',
        action: 'Compartir Compra',
        title: 'compras',
        party: 'Proveedor',
        icon: ShoppingBag,
        tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
        accent: 'text-sky-700 dark:text-sky-400',
        tint: 'bg-sky-500/10'
    }
}

export const formatDocumentDate = documentDateLabel
