/**
 * Host context-menu contributions for the workspace row's "..." menu.
 *
 * The browser owns the workspace row menu (edit project, remove folder, pin,
 * move to section, rename, delete), but the host also contributes workspace
 * actions through `ctx.contextMenus` — today "Reveal in file manager", and
 * from DSH 0.2.3-alpha.4 "Archive all sessions". This module resolves those
 * contributions for one captured workspace target and maps the plain action
 * views onto Menu entries, so a host action lands in our menu without the
 * plugin re-implementing it.
 *
 * Contributions the browser already renders itself are filtered out by their
 * provider id: rename and delete stay plugin-owned so their dialogs, toasts,
 * and translations remain the ones this package ships.
 *
 * The host service is optional (older hosts have no `contextMenus`), and the
 * provider set may change while a menu is open, so resolution is lazy and
 * fail-open: a missing service yields no entries and the menu keeps working.
 */

import type { ReactNode } from 'react'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MenuActionView } from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'

/** Provider ids whose actions this browser already renders itself. */
const PLUGIN_OWNED_PROVIDERS: readonly string[] = ['workspace.rename', 'workspace.delete']

/** Menu-entry id prefix for host-contributed rows, so selection can be routed back. */
export const CONTRIBUTED_PREFIX = 'contributed:'

/** Workspace target the host contributions are resolved against. */
export interface WorkspaceMenuTarget {
  readonly workspaceId: string
  readonly path: string
  readonly displayTitle: string
}

/** One resolved menu occurrence plus the host registry's selection callback. */
export interface WorkspaceMenuResolution {
  readonly source: { getSnapshot(): readonly MenuActionView[]; subscribe(fn: () => void): () => void }
  select(id: string): void
  dispose(): void
}

/** The slice of the host `contextMenus` service this module consumes. */
interface ContextMenuService {
  resolve?(target: { kind: 'workspace'; value: WorkspaceMenuTarget }): WorkspaceMenuResolution | undefined
}

let hostContext: ClientContext | undefined

/**
 * Remember the client context so resolution can read the optional service
 * lazily; calling this twice (a reloaded plugin) replaces the previous one.
 * @param ctx - client plugin context.
 */
export function setWorkspaceContextMenuHost(ctx: ClientContext | undefined): void {
  hostContext = ctx
}

/** Read the host context-menu service, tolerating hosts that do not provide it. */
function contextMenuService(): ContextMenuService | undefined {
  if (hostContext === undefined) return undefined
  try {
    const service =
      (hostContext.get?.('contextMenus') as ContextMenuService | undefined) ??
      (hostContext as unknown as { contextMenus?: ContextMenuService }).contextMenus
    return service !== null && typeof service === 'object' ? service : undefined
  } catch {
    return undefined
  }
}

/**
 * Resolve the host's workspace contributions for one row.
 * @param target - captured workspace identity (workspace id, path, title).
 * @returns the occurrence, or undefined when the host has no menu service.
 */
export function resolveWorkspaceMenu(target: WorkspaceMenuTarget): WorkspaceMenuResolution | undefined {
  const service = contextMenuService()
  if (typeof service?.resolve !== 'function') return undefined
  try {
    return service.resolve({ kind: 'workspace', value: target })
  } catch {
    return undefined
  }
}

/** Provider id encoded into a resolved action id (`provider/action`). */
function providerOf(actionId: string): string {
  const slash = actionId.indexOf('/')
  return slash === -1 ? '' : decodeURIComponent(actionId.slice(0, slash))
}

/** Action id inside its provider (`provider/action`). */
function actionOf(actionId: string): string {
  const slash = actionId.indexOf('/')
  return slash === -1 ? actionId : decodeURIComponent(actionId.slice(slash + 1))
}

/**
 * Map resolved host action views onto menu entries.
 *
 * Plugin-owned providers are dropped, nested actions become submenus, and
 * `separatorBefore` becomes a separator entry above its row.
 * @param views - plain action views from one resolution snapshot.
 * @param renderIcon - optional icon renderer keyed by the host icon entry key.
 * @returns entries to append to the browser's own workspace menu rows.
 */
export function contributedWorkspaceEntries(
  views: readonly MenuActionView[],
  renderIcon?: (icon: NonNullable<MenuActionView['icon']>) => ReactNode,
): MenuEntry[] {
  return views.flatMap((view) => {
    if (PLUGIN_OWNED_PROVIDERS.includes(providerOf(view.id))) return []
    const id = `${CONTRIBUTED_PREFIX}${view.id}`
    const icon = view.icon === undefined ? undefined : renderIcon?.(view.icon)
    const row: MenuEntry = {
      id,
      label: view.label,
      ...(icon === undefined ? {} : { icon }),
      ...(view.disabled === true ? { disabled: true } : {}),
      ...(view.danger === true ? { danger: true } : {}),
      ...(view.children === undefined
        ? {}
        : { submenu: contributedWorkspaceEntries(view.children, renderIcon) }),
    }
    return view.separatorBefore === true
      ? [{ type: 'separator', id: `${id}:separator` } as MenuEntry, row]
      : [row]
  })
}

/**
 * Action id carried by a contributed entry id.
 * @param entryId - id handed to the menu's onSelect.
 * @returns the host action id, or undefined for the browser's own rows.
 */
export function contributedActionId(entryId: string): string | undefined {
  if (!entryId.startsWith(CONTRIBUTED_PREFIX)) return undefined
  const actionId = entryId.slice(CONTRIBUTED_PREFIX.length)
  return actionId === '' ? undefined : actionId
}

/** Readable action name for a host action id (used for shortcut-less labels). */
export function contributedActionName(actionId: string): string {
  return actionOf(actionId)
}
