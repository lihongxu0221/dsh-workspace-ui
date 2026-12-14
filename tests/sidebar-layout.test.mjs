import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFAULT_PINNED, moveEntry, normalizeLayout, parseLayout, serializeLayout,
} from '../lib/types/client/sidebar/layout.js'

const layout = (pinned, more) => ({ pinned, more })

describe('sidebar layout normalize', () => {
  it('keeps saved entries that are not registered yet (load race)', () => {
    // 侧栏还没把 b 注册进来：b 必须留在「更多」里，不能被当成已删除。
    const next = normalizeLayout(layout(['plugins'], ['a', 'b']), ['a'])
    assert.deepEqual(next, layout(['plugins'], ['a', 'b']))
  })

  it('does not resurrect a saved entry into the wrong zone after a move', () => {
    const next = normalizeLayout(layout(['plugins'], ['a']), ['a', 'plugins'])
    assert.deepEqual(next, layout(['plugins'], ['a']))
  })

  it('migrates the legacy fixed panel back to the head of the pinned zone', () => {
    // 旧版本把 plugins 排除在布局数据之外，升级后要回到常驻区首部。
    const next = normalizeLayout(layout(['a'], ['b']), ['a', 'b', 'plugins'])
    assert.deepEqual(next, layout(['plugins', 'a'], ['b']))
  })

  it('pins plugins by default for a fresh profile', () => {
    const next = normalizeLayout(undefined, ['plugins', 'a', 'b'])
    assert.deepEqual(next, layout([...DEFAULT_PINNED], ['a', 'b']))
  })

  it('appends newly registered entries to the end of more', () => {
    const next = normalizeLayout(layout(['plugins', 'x'], ['a']), ['a', 'x', 'fresh'])
    assert.deepEqual(next, layout(['plugins', 'x'], ['a', 'fresh']))
  })

  it('never lists one entry in both zones', () => {
    const next = normalizeLayout(layout(['plugins', 'a', 'a'], ['a', 'b', 'b']), ['a', 'b', 'plugins'])
    assert.deepEqual(next, layout(['plugins', 'a'], ['b']))
  })

  it('round-trips through the stored form', () => {
    const stored = serializeLayout(layout(['plugins', 'a'], ['b']))
    assert.deepEqual(parseLayout(stored), layout(['plugins', 'a'], ['b']))
  })

  it('ignores malformed stored payloads', () => {
    assert.equal(parseLayout(null), undefined)
    assert.equal(parseLayout(''), undefined)
    assert.equal(parseLayout('{"pinned":[]}'), undefined)
    assert.equal(parseLayout('not json'), undefined)
  })
})

describe('sidebar layout move', () => {
  it('lets plugins leave the pinned zone (no longer a fixed entry)', () => {
    const next = moveEntry(layout(['plugins'], ['a']), { id: 'plugins', zone: 'more', index: 1 })
    assert.deepEqual(next, layout([], ['a', 'plugins']))
  })

  it('lets plugins come back from more to pinned', () => {
    const next = moveEntry(layout(['a'], ['plugins']), { id: 'plugins', zone: 'pinned', index: 0 })
    assert.deepEqual(next, layout(['plugins', 'a'], []))
  })

  it('ignores an unknown entry', () => {
    const before = layout(['a'], ['b'])
    assert.deepEqual(moveEntry(before, { id: 'ghost', zone: 'pinned', index: 0 }), before)
  })

  it('clamps an out-of-range index to the end', () => {
    const next = moveEntry(layout(['a'], ['b']), { id: 'a', zone: 'more', index: 99 })
    assert.deepEqual(next, layout([], ['b', 'a']))
  })
})
