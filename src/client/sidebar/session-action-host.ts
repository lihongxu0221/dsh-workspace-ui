import type { Context as ClientContext } from '@deepseek-ai/cordis'

/**
 * Whether the host declared the `sidebar.session.action` HOC slot and our
 * occupant currently replaces the native new-session button in place.
 * When true the standalone nav must not draw a second new-session row.
 */
let hosted = false
const listeners = new Set<() => void>()

export function isSessionActionHosted(): boolean {
  return hosted
}

export function setSessionActionHosted(next: boolean): void {
  if (hosted === next) return
  hosted = next
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // ignore listener failures
    }
  }
}

export function subscribeSessionActionHosted(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function resolveStartSession(ctx: ClientContext): (() => Promise<void> | void) | undefined {
  try {
    const uiWorkspace = (ctx.get?.('uiWorkspace') ?? (ctx as unknown as { uiWorkspace?: unknown })?.uiWorkspace) as {
      startSession?: () => Promise<void> | void
    }
    return typeof uiWorkspace?.startSession === 'function' ? () => uiWorkspace.startSession!() : undefined
  } catch {
    return undefined
  }
}
