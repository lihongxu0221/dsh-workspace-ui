import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CONTRIBUTED_PREFIX, contributedActionId, contributedActionName, contributedWorkspaceEntries,
} from '../lib/types/client/workspace-context-menu.js'

/** Minimal resolved action view, the shape the host registry hands over. */
function view(id, extra = {}) {
  return { id, label: id, ...extra }
}

describe('workspace context menu contributions', () => {
  it('maps a host action onto a contributed menu row', () => {
    const entries = contributedWorkspaceEntries([view('workspace.archiveAllSessions/archiveAllSessions')])
    assert.deepEqual(entries, [{
      id: `${CONTRIBUTED_PREFIX}workspace.archiveAllSessions/archiveAllSessions`,
      label: 'workspace.archiveAllSessions/archiveAllSessions',
    }])
  })

  it('drops rename and delete because the browser renders them itself', () => {
    const entries = contributedWorkspaceEntries([
      view('workspace.rename/rename'),
      view('workspace.delete/delete'),
      view('open-in-app.workspace/reveal'),
    ])
    assert.deepEqual(entries.map(entry => entry.id), [`${CONTRIBUTED_PREFIX}open-in-app.workspace/reveal`])
  })

  it('keeps the destructive flag and disabled state of a host row', () => {
    const [entry] = contributedWorkspaceEntries([
      view('workspace.archiveAllSessions/archiveAllSessions', { danger: true, disabled: true }),
    ])
    assert.equal(entry.danger, true)
    assert.equal(entry.disabled, true)
  })

  it('turns separatorBefore into a separator entry above its row', () => {
    const entries = contributedWorkspaceEntries([
      view('workspace.archiveAllSessions/archiveAllSessions', { separatorBefore: true }),
    ])
    assert.equal(entries.length, 2)
    assert.equal(entries[0].type, 'separator')
    assert.equal(entries[1].id, `${CONTRIBUTED_PREFIX}workspace.archiveAllSessions/archiveAllSessions`)
  })

  it('nests children as a submenu', () => {
    const [entry] = contributedWorkspaceEntries([view('workspace.group/group', {
      children: [view('workspace.group/inner'), view('workspace.group/second')],
    })])
    assert.deepEqual(entry.submenu.map(child => child.id), [
      `${CONTRIBUTED_PREFIX}workspace.group/inner`,
      `${CONTRIBUTED_PREFIX}workspace.group/second`,
    ])
  })

  it('renders icons only through the supplied renderer', () => {
    const icon = { key: 'archive' }
    const [plain] = contributedWorkspaceEntries([view('workspace.archiveAllSessions/a', { icon })])
    assert.equal(plain.icon, undefined)
    const [rendered] = contributedWorkspaceEntries(
      [view('workspace.archiveAllSessions/a', { icon })],
      value => `icon:${value.key}`,
    )
    assert.equal(rendered.icon, 'icon:archive')
  })

  it('routes only contributed ids back to the host', () => {
    assert.equal(contributedActionId('rename'), undefined)
    assert.equal(contributedActionId('delete'), undefined)
    assert.equal(contributedActionId(CONTRIBUTED_PREFIX), undefined)
    assert.equal(
      contributedActionId(`${CONTRIBUTED_PREFIX}workspace.archiveAllSessions/archiveAllSessions`),
      'workspace.archiveAllSessions/archiveAllSessions',
    )
  })

  it('decodes the action name out of a resolved id', () => {
    assert.equal(contributedActionName('workspace.archiveAllSessions/archiveAllSessions'), 'archiveAllSessions')
    assert.equal(contributedActionName('workspace.group%2Fsub/inner'), 'inner')
  })
})
