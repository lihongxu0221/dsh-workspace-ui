import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { filterWorkspaceRows } from '../lib/types/client/workspace-picker-search.js'

const rows = [
  { workspaceId: 'a', path: 'E:\\work\\alpha' },
  { workspaceId: 'b', path: 'E:\\personal\\beta' },
]

const labelOf = (row) => row.path.split(/[\\/]+/).filter(Boolean).pop() ?? 'workspace'

describe('workspace picker search', () => {
  it('keeps every row for an empty or whitespace query', () => {
    assert.deepEqual(filterWorkspaceRows(rows, labelOf, ''), rows)
    assert.deepEqual(filterWorkspaceRows(rows, labelOf, '   '), rows)
  })

  it('matches the displayed label case-insensitively', () => {
    assert.deepEqual(filterWorkspaceRows(rows, labelOf, 'ALPHA').map(row => row.workspaceId), ['a'])
  })

  it('matches the full host path, not just the label', () => {
    assert.deepEqual(filterWorkspaceRows(rows, labelOf, 'personal').map(row => row.workspaceId), ['b'])
  })

  it('returns no rows when nothing matches', () => {
    assert.deepEqual(filterWorkspaceRows(rows, labelOf, 'zzz'), [])
  })

  it('trims surrounding whitespace from the query', () => {
    assert.deepEqual(filterWorkspaceRows(rows, labelOf, '  beta  ').map(row => row.workspaceId), ['b'])
  })
})
