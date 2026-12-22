<script lang="ts">
    import { tick } from 'svelte'
    import { ArrowUp } from '@lucide/svelte'
    import type { TeamDocumentKind } from '$lib/api/requests/teamChat/types'
    import { sendableBody } from '../utils/teamChat'
    import { TEAM_MESSAGE_MAX_LENGTH } from '../constants'
    import AttachMenu from './AttachMenu.svelte'
    import PendingFile from './PendingFile.svelte'

    const MAX_HEIGHT_PX = 140

    interface Props {
        name: string
        value: string
        onChange: (value: string) => void
        onSend: (body: string, files: File[]) => void
        files: File[]
        onAddFiles: (files: File[]) => void
        onRemoveFile: (index: number) => void
        fileError: string | null
        onShare: (kind: TeamDocumentKind) => void
        /** En un hilo: otro rótulo y otro texto guía. */
        label?: string
        placeholder?: string
    }
    let {
        name,
        value,
        onChange,
        onSend,
        files,
        onAddFiles,
        onRemoveFile,
        fileError,
        onShare,
        label,
        placeholder
    }: Props = $props()

    let field = $state<HTMLTextAreaElement>()
    /** En pantallas táctiles Enter salta de línea y se envía con el botón. */
    const touch = () => window.matchMedia?.('(pointer: coarse)').matches === true

    $effect(() => {
        void value
        const node = field
        if (!node) return
        node.style.height = 'auto'
        node.style.height = `${Math.min(node.scrollHeight, MAX_HEIGHT_PX)}px`
    })
    // Con teclado físico se escribe de una; en el teléfono no se abre solo.
    $effect(() => {
        if (field && !touch()) field.focus()
    })

    const ready = $derived(sendableBody(value))
    const tooLong = $derived(value.trim().length > TEAM_MESSAGE_MAX_LENGTH)
    const canSend = $derived(!tooLong && (Boolean(ready) || files.length > 0))
    const submit = () => {
        if (!canSend) return
        onSend(ready ?? '', files)
        onChange('')
        // Se mantiene el teclado abierto para seguir escribiendo.
        void tick().then(() => field?.focus())
    }
</script>

<form
    onsubmit={(event) => {
        event.preventDefault()
        submit()
    }}
    class="shrink-0 px-3 pt-1.5"
    style="padding-bottom:max(env(safe-area-inset-bottom), 10px)"
>
    {#if fileError}
        <p
            role="alert"
            class="mx-auto mb-1.5 max-w-[860px] px-2 text-[12px] font-medium text-destructive"
        >
            {fileError}
        </p>
    {/if}
    {#if files.length > 0}
        <ul class="mx-auto mb-2 flex max-w-[860px] gap-2 overflow-x-auto pt-1.5">
            {#each files as file, index (file)}
                <PendingFile {file} onRemove={() => onRemoveFile(index)} />
            {/each}
        </ul>
    {/if}
    <div class="mx-auto flex max-w-[860px] items-end gap-2">
        <AttachMenu {onShare} onPick={onAddFiles} />
        <div
            class="flex min-h-[40px] min-w-0 flex-1 items-end gap-2 rounded-[20px] border bg-card py-[3px] pl-3.5 pr-[3px] {tooLong
                ? 'border-destructive'
                : 'border-border focus-within:border-primary/50'}"
        >
            <!-- 16px: con menos, iOS hace zoom al enfocar. -->
            <textarea
                bind:this={field}
                {value}
                rows="1"
                oninput={(event) => onChange(event.currentTarget.value)}
                onpaste={(event) => {
                    const pasted = Array.from(event.clipboardData?.files ?? [])
                    if (pasted.length === 0) return
                    event.preventDefault()
                    onAddFiles(pasted)
                }}
                onkeydown={(event) => {
                    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || touch())
                        return
                    event.preventDefault()
                    submit()
                }}
                placeholder={placeholder ?? `Escribe a ${name}…`}
                aria-label={label ?? `Mensaje para ${name}`}
                class="min-h-[32px] min-w-0 flex-1 resize-none bg-transparent py-1 text-[16px] leading-[1.4] text-foreground caret-primary outline-none placeholder:text-muted-foreground"
            ></textarea>
            {#if tooLong}
                <span class="self-center text-[11px] font-medium tabular-nums text-destructive">
                    {value.trim().length}/{TEAM_MESSAGE_MAX_LENGTH}
                </span>
            {/if}
            <button
                type="submit"
                disabled={!canSend}
                onpointerdown={(event) => event.preventDefault()}
                aria-label="Enviar mensaje"
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full active:scale-[0.94] {canSend
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'}"
            >
                <ArrowUp size={16} strokeWidth={2.5} />
            </button>
        </div>
    </div>
</form>
