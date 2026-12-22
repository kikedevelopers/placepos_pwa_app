<script lang="ts">
    import { initialsOf } from '$lib/components/appHeader'

    let {
        name,
        online,
        size = 'md'
    }: { name: string; online: boolean; size?: 'md' | 'lg' } = $props()
</script>

<span class="relative flex shrink-0">
    <span
        aria-hidden="true"
        class="flex items-center justify-center rounded-full bg-gradient-to-b from-[#a9b1c2] to-[#7f889c] font-semibold text-white dark:from-[#6b7387] dark:to-[#4a5164] {size ===
        'lg'
            ? 'h-20 w-20 text-[26px]'
            : 'h-11 w-11 text-[14px]'}"
    >
        {initialsOf(name) || '?'}
    </span>
    <span
        data-online={online}
        aria-hidden="true"
        class="absolute rounded-full ring-2 ring-card transition-colors duration-200 {size === 'lg'
            ? 'bottom-0.5 right-0.5 h-3.5 w-3.5'
            : 'bottom-0 right-0 h-3 w-3'} {online
            ? 'bg-emerald-500'
            : 'bg-slate-300 dark:bg-slate-600'}"
    ></span>
</span>
