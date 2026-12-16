import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isSessionActionHosted,
  resolveStartSession,
  setSessionActionHosted,
  subscribeSessionActionHosted,
} from '../lib/types/client/sidebar/session-action-host.js'

describe('sidebar session.action HOC host state', () => {
  it('toggles hosted state and notifies subscribers only on change', () => {
    let calls = 0
    const unsub = subscribeSessionActionHosted(() => {
      calls++
    })
    setSessionActionHosted(true)
    assert.equal(isSessionActionHosted(), true)
    assert.equal(calls, 1)
    setSessionActionHosted(true)
    assert.equal(calls, 1)
    setSessionActionHosted(false)
    assert.equal(isSessionActionHosted(), false)
    assert.equal(calls, 2)
    unsub()
    setSessionActionHosted(true)
    assert.equal(calls, 2)
    setSessionActionHosted(false)
  })

  it('isolates a throwing listener', () => {
    const unsub = subscribeSessionActionHosted(() => {
      throw new Error('boom')
    })
    setSessionActionHosted(true)
    assert.equal(isSessionActionHosted(), true)
    setSessionActionHosted(false)
    unsub()
  })

  it('resolveStartSession wraps ctx.uiWorkspace.startSession', async () => {
    let called = 0
    const ctx = {
      get: name => (name === 'uiWorkspace' ? { startSession: async () => { called++ } } : undefined),
    }
    const start = resolveStartSession(ctx)
    assert.equal(typeof start, 'function')
    await start()
    assert.equal(called, 1)
    assert.equal(resolveStartSession({ get: () => undefined }), undefined)
  })
})
