import type { Context as ClientContext } from '@deepseek-ai/cordis'
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives'
import { MessageSquarePlus } from 'lucide-react'
import { useCallback, useMemo, useState, type FC } from 'react'

const IconNewChat =
  ((primitives as Record<string, unknown>).IconNewChatOutlineMedium as FC<{ size?: number }>) ??
  ((primitives as Record<string, unknown>).IconNewChatOutlineRegular as FC<{ size?: number }>) ??
  MessageSquarePlus

const Tooltip = (primitives as Record<string, unknown>).Tooltip as
  | FC<{
      label: string
      shortcutKeys?: string[]
      side?: 'right' | 'top' | 'bottom' | 'left'
      delayMs?: number
      disabled?: boolean
      children: React.ReactElement
    }>
  | undefined

const ShortcutKeys = (primitives as Record<string, unknown>).ShortcutKeys as
  | FC<{
      keys: string[]
      variant?: 'plain' | 'solid'
    }>
  | undefined

export function getNewSessionShortcut(): { aria?: string; keys?: string[] } {
  if (typeof document === 'undefined') return {}
  const btn = document.querySelector('button[class*="newSession"]')
  const aria = btn?.getAttribute('aria-keyshortcuts') || undefined
  if (!aria) {
    const isMac =
      typeof navigator !== 'undefined' &&
      /Mac|iPhone|iPod|iPad/i.test(navigator.platform || navigator.userAgent)
    return isMac
      ? { aria: '⌥⌘N', keys: ['⌥', '⌘', 'N'] }
      : { aria: 'Ctrl+Alt+N', keys: ['Ctrl', 'Alt', 'N'] }
  }
  const keys = aria
    .split('+')
    .map(k => {
      const lower = k.trim().toLowerCase()
      if (lower === 'control') return 'Ctrl'
      if (lower === 'alt') return 'Alt'
      if (lower === 'shift') return 'Shift'
      if (lower === 'meta' || lower === 'command') return '⌘'
      return k.trim()
    })
  return { aria, keys }
}

/** Shared new-session starter: prefers ctx.uiWorkspace.startSession, falls back to the native button. */
export function useStartSession(ctx: ClientContext): { starting: boolean; startSession: () => Promise<void> } {
  const [starting, setStarting] = useState(false)
  const startSession = useCallback(async () => {
    if (starting) return
    setStarting(true)
    try {
      const uiWorkspace = (ctx.get?.('uiWorkspace') ?? (ctx as unknown as { uiWorkspace?: unknown })?.uiWorkspace) as {
        startSession?: () => Promise<void> | void
      }
      if (typeof uiWorkspace?.startSession === 'function') {
        await Promise.resolve(uiWorkspace.startSession())
      } else {
        // 回退触发原生隐藏按钮
        const nativeNewSession = document.querySelector('button[class*="newSession"]') as HTMLButtonElement | null
        nativeNewSession?.click()
      }
    } catch (err) {
      console.warn('startSession failed:', err)
    } finally {
      setStarting(false)
    }
  }, [ctx, starting])
  return { starting, startSession }
}

export const NewSessionButton: FC<{ ctx: ClientContext; label: string }> = ({ ctx, label }) => {
  const { starting, startSession } = useStartSession(ctx)
  const shortcut = useMemo(() => getNewSessionShortcut(), [])

  const button = (
    <button
      type="button"
      className="wui-sb-row wui-sb-new-session-row"
      aria-label={label}
      aria-keyshortcuts={shortcut.aria}
      aria-disabled={starting}
      onClick={startSession}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          void startSession()
        }
      }}
    >
      <span className="wui-sb-glyph" aria-hidden="true">
        <IconNewChat size={16} />
      </span>
      <span className="wui-sb-title">{label}</span>
      {ShortcutKeys && shortcut.keys && shortcut.keys.length > 0 && (
        <span className="wui-sb-shortcut" aria-hidden="true">
          <ShortcutKeys keys={shortcut.keys} />
        </span>
      )}
    </button>
  )

  return Tooltip ? (
    <Tooltip label={label} shortcutKeys={shortcut.keys} delayMs={500} side="right">
      {button}
    </Tooltip>
  ) : (
    button
  )
}
