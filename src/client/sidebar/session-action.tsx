import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { useEffect, useState, type FC, type ReactNode } from 'react'
import { NewSessionButton } from './NewSessionButton.tsx'
import {
  isSessionActionHosted,
  resolveStartSession,
  subscribeSessionActionHosted,
} from './session-action-host.ts'

type SessionActionProps = {
  wide?: boolean
  children?: ReactNode
  t?: (key: string, fallback?: string) => string
}

/**
 * HOC occupant for `sidebar.session.action` (DSH 0.2.3-alpha.4+ / Codex UI 2.4.8 #116).
 * Replaces only the native new-session button in the expanded sidebar; third-party
 * occupants wrap this layer and stay visible in the same row. Returns `children`
 * when collapsed, when our sidebar plugin is inactive, or when no starter exists.
 */
export function createSessionActionLayer(ctx: ClientContext): FC<SessionActionProps> {
  const SessionActionLayer: FC<SessionActionProps> = ({ wide = false, children, t }) => {
    const [replace, setReplace] = useState(() => isSessionActionHosted())

    useEffect(() => {
      const sync = () => setReplace(isSessionActionHosted())
      const unsubscribe = subscribeSessionActionHosted(sync)
      sync()
      return unsubscribe
    }, [])

    if (!replace || !wide || !resolveStartSession(ctx)) return <>{children}</>

    const label = t?.('sidebar.newSession', '新会话') ?? '新会话'
    return <NewSessionButton ctx={ctx} label={label} />
  }
  return SessionActionLayer
}
