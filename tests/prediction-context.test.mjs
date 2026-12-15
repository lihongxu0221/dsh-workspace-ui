import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isPredictableUserMessage, prioritizeQuestionAnswers } from '../lib/types/prediction-context.js'
import { buildPrompt } from '../lib/types/composer-prediction.js'

const OPTIONS = { maxMessages: 10, maxChars: 8_000, maxToolNotes: 0 }

function textMessage(role, text, source) {
  return { role, source, content: [{ type: 'text', text }] }
}

function sessionOf(messages) {
  return { deriveMessages: () => messages }
}

describe('prediction prompt context', () => {
  it('accepts real user messages, question replies, and messages without a source', () => {
    assert.equal(isPredictableUserMessage(undefined), true)
    assert.equal(isPredictableUserMessage({ kind: 'user' }), true)
    assert.equal(isPredictableUserMessage({ kind: 'user-question-reply' }), true)
    assert.equal(isPredictableUserMessage({}), true)
  })

  it('rejects internal context and tool sources', () => {
    assert.equal(isPredictableUserMessage({ kind: 'runtime-context' }), false)
    assert.equal(isPredictableUserMessage({ kind: 'tool' }), false)
    assert.equal(isPredictableUserMessage({ kind: 'system-prompt' }), false)
  })

  it('drops runtime-context user messages from the prompt tail', () => {
    const prompt = buildPrompt(sessionOf([
      textMessage('user', 'real question', { kind: 'user' }),
      textMessage('user', 'RUNTIME_CONTEXT_SECRET', { kind: 'runtime-context' }),
      textMessage('assistant', 'answer', { kind: 'model' }),
    ]), OPTIONS, 'next', '')
    assert.ok(prompt.includes('real question'))
    assert.ok(!prompt.includes('RUNTIME_CONTEXT_SECRET'))
  })

  it('keeps a user message without a source', () => {
    const prompt = buildPrompt(sessionOf([
      textMessage('user', 'plain user text'),
      textMessage('assistant', 'answer', { kind: 'model' }),
    ]), OPTIONS, 'next', '')
    assert.ok(prompt.includes('plain user text'))
  })

  it('reorders question-card replies so answers survive the clip', () => {
    const reply = JSON.stringify({
      kind: 'answer_to_pending_question',
      tool: 'ask_user_question',
      callId: 'c1',
      questions: [{ id: 'q1', question: 'Which branch?' }],
      answers: [{ id: 'q1', value: 'main' }],
    })
    const prompt = buildPrompt(sessionOf([
      textMessage('user', reply, { kind: 'user-question-reply' }),
      textMessage('assistant', 'ok', { kind: 'model' }),
    ]), OPTIONS, 'next', '')
    assert.ok(prompt.indexOf('answers') >= 0 && prompt.indexOf('answers') < prompt.indexOf('questions'))
    assert.ok(prompt.includes('main'))
  })

  it('leaves non-question text untouched', () => {
    assert.equal(prioritizeQuestionAnswers('plain text'), 'plain text')
    assert.equal(prioritizeQuestionAnswers('{"questions":[]}'), '{"questions":[]}')
  })
})
