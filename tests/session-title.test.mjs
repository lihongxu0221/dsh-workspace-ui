import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { shouldSkipAutoTitle } from '../lib/types/session-title.js'

/** Session shape the title scoping reads (id + optional origin/header). */
function session(overrides = {}) {
  return { id: 'session-1', ...overrides }
}

describe('automatic session title scoping', () => {
  it('titles a plain primary session', () => {
    assert.equal(shouldSkipAutoTitle(session()), false)
  })

  it('titles a rewind session even when it carries a parent session', () => {
    assert.equal(shouldSkipAutoTitle(session({ origin: 'rewind', header: { parentSession: 'parent' } })), false)
    assert.equal(shouldSkipAutoTitle(session({ header: { origin: 'rewind', parentSession: 'parent' } })), false)
  })

  it('skips side and subagent sessions', () => {
    assert.equal(shouldSkipAutoTitle(session({ origin: 'side' })), true)
    assert.equal(shouldSkipAutoTitle(session({ origin: 'subagent' })), true)
    assert.equal(shouldSkipAutoTitle(session({ header: { origin: 'side' } })), true)
  })

  it('skips child sessions that carry no origin', () => {
    assert.equal(shouldSkipAutoTitle(session({ header: { parentSession: 'parent' } })), true)
  })

  it('skips automation and IM channel sessions', () => {
    assert.equal(shouldSkipAutoTitle(session({ id: 'dsh-automation-session-1' })), true)
    assert.equal(shouldSkipAutoTitle(session({ id: 'im:123' })), true)
  })
})
