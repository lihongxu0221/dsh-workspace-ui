import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ECHO_MIN_CHARS, echoIdentities, echoIdentity, isAssistantEcho } from '../lib/types/prediction-echo.js'

const LONG = 'The migration is complete and every consumer package resolves against the new baseline without a single missing symbol.'

describe('prediction echo identities', () => {
  it('normalizes case, whitespace and trailing punctuation', () => {
    assert.equal(echoIdentity('  Hello   World.  '), 'hello world')
    assert.equal(echoIdentity('已完成，'), '已完成')
  })

  it('collects only lines at or above the minimum length', () => {
    const echoes = echoIdentities(['short line', LONG])
    assert.equal(echoes.size, 1)
    assert.equal(echoes.has(echoIdentity(LONG)), true)
  })

  it('keeps each line of a multi-line reply separately', () => {
    const second = 'A second long assistant paragraph that is also above the configured minimum character count.'
    const echoes = echoIdentities([`${LONG}\n${second}`])
    assert.equal(echoes.size, 2)
  })

  it('flags a verbatim echo regardless of casing and trailing punctuation', () => {
    const echoes = echoIdentities([LONG])
    assert.equal(isAssistantEcho(`${LONG}`, echoes), true)
    assert.equal(isAssistantEcho(LONG.toUpperCase(), echoes), true)
    assert.equal(isAssistantEcho(`${LONG}.`, echoes), true)
  })

  it('does not flag short candidates or paraphrases', () => {
    const echoes = echoIdentities([LONG])
    assert.equal(isAssistantEcho('ok', echoes), false)
    assert.equal(isAssistantEcho('The migration is done and every consumer package resolves against the new baseline.', echoes), false)
  })

  it('ignores empty input and respects the minimum override', () => {
    assert.equal(echoIdentities([]).size, 0)
    assert.equal(echoIdentities(['']).size, 0)
    assert.equal(ECHO_MIN_CHARS, 60)
    assert.equal(echoIdentities(['a short assistant line'], 5).size, 1)
  })
})
