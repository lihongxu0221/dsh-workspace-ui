/**
 * Picker search filter for the workspace list. The host Menu renders the
 * search field, keyboard navigation, and the empty state, but its `search`
 * prop is controlled: the owner filters the rows. This module holds that
 * matching rule so the picker and its tests share one definition.
 */

/** The slice of a Workspace row the search needs. */
export interface WorkspaceSearchSource {
  readonly workspaceId: string
  readonly path: string
}

/**
 * Filter workspace rows by a query against the displayed label or the full
 * host path (case-insensitive substring). An empty or whitespace-only query
 * keeps every row in its original order.
 * @param rows - workspaces in menu order.
 * @param labelOf - the row's displayed label (title plus distinguishing suffix).
 * @param query - raw search field value.
 * @returns the matching rows in menu order.
 */
export function filterWorkspaceRows<T extends WorkspaceSearchSource>(
  rows: readonly T[],
  labelOf: (row: T) => string,
  query: string,
): readonly T[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return rows
  return rows.filter(row =>
    labelOf(row).toLowerCase().includes(needle) || row.path.toLowerCase().includes(needle),
  )
}
