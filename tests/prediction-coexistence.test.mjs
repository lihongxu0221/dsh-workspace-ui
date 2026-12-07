import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  COEXISTING_PREDICTION_PLUGIN,
  coexistingPredictionPlugin,
  createPredictionCoexistenceProbe,
} from '../lib/types/client/composer/prediction-coexistence.js'

function snapshot(entries) {
  return { entries }
}

describe('prediction coexistence detection', () => {
  it('finds the external prediction plugin when it is enabled', () => {
    const found = coexistingPredictionPlugin(snapshot([
      { moduleName: '@deepseek-ai/dsh-client-ui-sidebar', enabled: true },
      { moduleName: 'dsh-composer-predictions', enabled: true },
    ]))
    assert.equal(found, 'dsh-composer-predictions')
    assert.equal(COEXISTING_PREDICTION_PLUGIN, 'dsh-composer-predictions')
  })

  it('matches scoped names and subpath entry modules', () => {
    assert.equal(coexistingPredictionPlugin(snapshot([
      { moduleName: '@acme/dsh-composer-predictions', enabled: true },
    ])), '@acme/dsh-composer-predictions')
    assert.equal(coexistingPredictionPlugin(snapshot([
      { moduleName: 'dsh-composer-predictions/client', enabled: true },
    ])), 'dsh-composer-predictions/client')
  })

  it('ignores disabled entries', () => {
    assert.equal(coexistingPredictionPlugin(snapshot([
      { moduleName: 'dsh-composer-predictions', enabled: false },
    ])), null)
  })

  it('ignores lookalike names', () => {
    assert.equal(coexistingPredictionPlugin(snapshot([
      { moduleName: 'my-dsh-composer-predictions-extra', enabled: true },
    ])), null)
  })

  it('fails open on unknown or malformed snapshots', () => {
    assert.equal(coexistingPredictionPlugin(null), null)
    assert.equal(coexistingPredictionPlugin(undefined), null)
    assert.equal(coexistingPredictionPlugin({}), null)
    assert.equal(coexistingPredictionPlugin({ entries: 'nope' }), null)
    assert.equal(coexistingPredictionPlugin(snapshot([null, 42, { enabled: true }])), null)
  })

  it('probe returns null when the host exposes no inventory remote', async () => {
    const probe = createPredictionCoexistenceProbe({ remote: {} })
    assert.equal(await probe(), null)
  })

  it('probe returns null when the remote rejects', async () => {
    const probe = createPredictionCoexistenceProbe({
      remote: { pluginInventory: { list: async () => { throw new Error('offline') } } },
    })
    assert.equal(await probe(), null)
  })

  it('probe reports the plugin from a live inventory call', async () => {
    const probe = createPredictionCoexistenceProbe({
      remote: { pluginInventory: { list: async () => snapshot([{ moduleName: 'dsh-composer-predictions', enabled: true }]) } },
    })
    assert.equal(await probe(), 'dsh-composer-predictions')
  })
})
