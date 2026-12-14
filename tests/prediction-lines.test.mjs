import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { trimToWholeLines } from '../lib/types/prediction-lines.js'

describe('prediction whole-line trimming', () => {
  it('drops the trailing partial line', () => {
    assert.equal(trimToWholeLines('first line\nsecond par'), 'first line\n')
  })

  it('keeps a single-line candidate instead of emptying it', () => {
    assert.equal(trimToWholeLines('a complete one-line suggestion'), 'a complete one-line suggestion')
  })

  it('keeps text that already ends with a newline', () => {
    assert.equal(trimToWholeLines('one\ntwo\n'), 'one\ntwo\n')
  })

  it('trims trailing whitespace when there is no newline', () => {
    assert.equal(trimToWholeLines('tail spaces   '), 'tail spaces')
  })

  it('returns an empty string for empty input', () => {
    assert.equal(trimToWholeLines(''), '')
  })
})
