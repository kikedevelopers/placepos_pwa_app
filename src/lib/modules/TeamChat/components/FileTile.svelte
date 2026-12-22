<script lang="ts">
    import { extensionOf, fileKind } from '../utils/attachments'

    let { name, class: className = '' }: { name: string; class?: string } = $props()

    const TONE = {
        pdf: 'bg-red-500/15 text-red-600 dark:text-red-400',
        excel: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        image: 'bg-sky-500/15 text-sky-700 dark:text-sky-400'
    } as const
</script>

<span
    aria-hidden="true"
    class="flex h-10 w-9 shrink-0 items-end justify-center rounded-md rounded-tr-xl pb-1.5 text-[9.5px] font-bold uppercase tracking-wide {className ||
        TONE[fileKind(name) ?? 'image']}"
>
    {extensionOf(name).slice(0, 4)}
</span>
