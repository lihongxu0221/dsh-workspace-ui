import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { predictionTokenBudget, REASONING_MIN_OUTPUT_TOKENS } from '../lib/types/prediction-budget.js'

describe('prediction output token budget', () => {
  it('keeps the configured budget on non-reasoning routes', () => {
    assert.equal(predictionTokenBudget(220, false), 220)
  })

  it('raises the budget to the reasoning minimum on reasoning routes', () => {
    assert.equal(predictionTokenBudget(220, true), REASONING_MIN_OUTPUT_TOKENS)
  })

  it('keeps a larger configured budget on reasoning routes', () => {
    assert.equal(predictionTokenBudget(2048, true), 2048)
  })
})
