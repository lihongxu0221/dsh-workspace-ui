/**
 * 侧栏导航布局模型：
 * 只保存「常驻顺序」与「收入更多的顺序」，入口本身仍由宿主注册与渲染。
 * 纯函数，方便单测；不读写 localStorage。
 *
 * 布局是用户的，不是注册表的投影：已保存的入口即使此刻尚未注册（侧栏还在
 * 加载、插件稍后启用）也必须原样保留。此前把「当前不可用」当成「已删除」，
 * 于是一次加载期拖动就能把尚未出现的入口永久挪进「更多」末尾。
 */

/**
 * 首次使用时默认常驻的入口（其余全部收入更多）。
 * `plugins` 在旧版本里是宿主固定项、从不写入布局数据，因此它必须同时出现在
 * 这里（新用户）与 {@link LEGACY_FIXED_PANEL_IDS}（老用户迁移）里。
 */
export const DEFAULT_PINNED: readonly string[] = ['plugins']

/**
 * 旧版本被排除在布局数据之外的固定入口。老用户的存档里没有这些 id，
 * 对齐时补回常驻区首部，保持升级前后的视觉位置不变。
 */
export const LEGACY_FIXED_PANEL_IDS: readonly string[] = ['plugins']

export const SIDEBAR_LAYOUT_KEY = 'michengai.workspace-ui.sidebar-layout.v1'

export type SidebarZone = 'pinned' | 'more'

export interface SidebarLayout {
  pinned: string[]
  more: string[]
}

export interface SidebarDropTarget {
  id: string
  zone: SidebarZone
  index: number
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string')

/** 解析持久化内容；格式不符时返回 undefined，由调用方回退默认布局。 */
export function parseLayout(raw: string | null): SidebarLayout | undefined {
  if (raw === null || raw === '') return undefined
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return undefined
    const { pinned, more } = data as Record<string, unknown>
    if (!isStringArray(pinned) || !isStringArray(more)) return undefined
    return { pinned, more }
  } catch {
    return undefined
  }
}

export function serializeLayout(layout: SidebarLayout): string {
  return JSON.stringify({ pinned: layout.pinned, more: layout.more })
}

/**
 * 把已保存布局与当前实际注册的入口对齐：
 * - 已保存的入口一律保留，即使此刻尚未注册（加载竞态、插件稍后启用）；
 * - 旧版本从未写入布局的固定入口补回常驻区首部；
 * - 新出现的入口追加到更多末尾，不打断用户已有顺序；
 * - 同一入口不会同时出现在两个分区。
 */
export function normalizeLayout(saved: SidebarLayout | undefined, availableIds: readonly string[]): SidebarLayout {
  const seen = new Set<string>()
  const pinned: string[] = []
  const more: string[] = []

  const take = (ids: readonly string[], bucket: string[]): void => {
    for (const id of ids) {
      if (seen.has(id)) continue
      seen.add(id)
      bucket.push(id)
    }
  }

  take(saved?.pinned ?? DEFAULT_PINNED, pinned)
  take(saved?.more ?? [], more)

  // 老存档迁移：固定入口过去不写入布局，补回常驻区首部以保持原位置。
  if (saved) {
    for (const id of LEGACY_FIXED_PANEL_IDS) {
      if (seen.has(id)) continue
      seen.add(id)
      pinned.unshift(id)
    }
  }

  for (const id of availableIds) {
    if (seen.has(id)) continue
    seen.add(id)
    more.push(id)
  }

  return { pinned, more }
}

/** 常驻区的实际渲染顺序。 */
export function orderedPinned(layout: SidebarLayout): string[] {
  return layout.pinned
}

/**
 * 把入口移动到目标分区的位置：
 * - 未知入口忽略；
 * - 越界索引收敛到末尾。
 */
export function moveEntry(layout: SidebarLayout, target: SidebarDropTarget): SidebarLayout {
  const known = new Set([...layout.pinned, ...layout.more])
  if (!known.has(target.id)) return layout

  const pinned = layout.pinned.filter(id => id !== target.id)
  const more = layout.more.filter(id => id !== target.id)
  const bucket = target.zone === 'pinned' ? pinned : more
  const index = Number.isFinite(target.index) ? Math.max(0, Math.min(Math.trunc(target.index), bucket.length)) : bucket.length
  bucket.splice(index, 0, target.id)

  return { pinned, more }
}
