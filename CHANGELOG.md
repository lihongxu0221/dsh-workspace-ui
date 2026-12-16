# Changelog

## Unreleased

- Scope automatic session titles to primary and rewind conversations
  (`src/session-title.ts`; synced from `@michengai/dsh-codex-ui` 2.4.23).
  `shouldSkipAutoTitle` now skips every session that declares an origin other
  than `rewind` (`side`, `subagent`) and keeps skipping child sessions without
  an origin, while a rewind conversation is titled even though it carries a
  parent session.

- Search the workspace picker (`src/client/workspace-picker-search.ts`,
  `WorkspacePicker.tsx`; synced from `@michengai/dsh-codex-ui` 2.4.0). The
  picker now passes the host `Menu` its `search` and `maxVisibleRows` props
  instead of building a listbox: rows filter case-insensitively on the
  displayed label or the full host path, the query resets on every open, and
  the pinned "Add workspace…" footer stays outside the filter.

- Keep third-party `sidebar.session.action` buttons beside the new-session row
  (`src/client/sidebar/session-action.tsx`, `NewSessionButton.tsx`,
  `session-action-host.ts`; synced from `@michengai/dsh-codex-ui` 2.4.22 #116).
  The sidebar now declares and registers the host's `sidebar.session.action`
  HOC slot, so buttons registered by other plugins render in the same row as
  this plugin's new-session button instead of being hidden with the native row.
  When the slot is not declared the sidebar falls back to its own button, and
  the newer "mounted after the native row" anchor keeps the navigation below
  the new-session row. The slot's host-owned template only passes `wide`, so
  the layer resolves its own label instead of relying on an injected `t`.

- Narrow the floating-glass conversation header rule from
  `[data-phase] header:not([class*=headerBlank])` to a direct-child selector
  (`src/client/theme/glass-css.gen.ts` and the backdrop blur in
  `src/client/theme/glass.ts`). Any nested `header` inside a tool block or
  card was picking up the floating capsule styling.

- Upgrade the DSH client generation pinned in `devDependencies` from
  `0.3.0-rc.1` to `0.3.0-rc.2` and regenerate `pnpm-lock.yaml`; rebuild
  `lib/types` and `lib/index.js`. No source change from the upgrade;
  `contract-check` passes against rc.2 (37 peers, 115 files / 145 named
  imports, 18 client-inject ids, 0 missing) and the suite is 150/150.

- Sync `@michengai/dsh-codex-ui` 2.4.21 (#133): the `Tab` keycap in inline
  prediction hints now uses the host UI font instead of the browser's monospace
  `<kbd>` default, and empty-composer hints reserve symmetric right-side spacing
  so the keycap no longer sits flush against the input card's edge
  (`src/client/composer/ComposerPredictionOverlay.tsx`).

- Keep a one-line prediction candidate on `max-tokens` truncation. The previous
  code sliced to the last newline, which is `-1` for single-line text and
  therefore emptied the candidate; the trimmed text now falls back to the whole
  line when there is no newline (`src/prediction-lines.ts`, used by
  `src/composer-prediction.ts`).

- Fix the new-session width handles never appearing: the element was stamped
  with `data-dcu-width-handle` while the injected CSS and the teardown query
  target `data-wui-width-handle` (`src/client/composer/composer-width.ts`).

- Consume the host's `ctx.contextMenus` workspace contributions in the workspace
  row menu (`src/client/workspace-context-menu.ts`). Host actions now appear
  between the browser's own rows and the destructive tail — "Reveal in file
  manager" on the current baseline, and "Archive all sessions" once the client
  baseline moves to DSH 0.2.3-alpha.4. Contributions are resolved lazily per open
  menu and subscribed, so an async provider that finishes while the menu is up
  still lands. The browser's own rename and delete keep their dialogs, toasts and
  translations: those two providers are filtered out. A host without a
  `contextMenus` service contributes nothing and the menu behaves as before.

- Sync two fixes from `@michengai/dsh-codex-ui` 2.4.17. (1) Coexistence with the
  external `dsh-composer-predictions` plugin: the composer reads the plugin
  inventory (`remote.pluginInventory.list()`, throttled to once a minute and
  refreshed on focus and when the settings dialog opens), and when that plugin is
  enabled it stops requesting predictions, leaves `Tab` to it, and says so in the
  settings card; disabling the other plugin restores predictions automatically.
  The probe fails open, so a host without the inventory remote behaves as before.
  (2) Continuation prompts now follow the language of the draft, and candidates
  that verbatim repeat a recent assistant reply are dropped
  (`src/prediction-echo.ts`, 60-character floor).
- Upgrade the DSH client generation pinned in `devDependencies` from
  `0.2.2-rc.3` to `0.2.2-rc.5` (`@deepseek-ai/cordis` stays `^4.1.0`) and
  regenerate `pnpm-lock.yaml`; rebuild `lib/client.js`, `lib/index.js` and the
  seven node entries against rc.5. No source behaviour change from the upgrade;
  `contract-check` passes against rc.5 (35 peers, 106 files / 135 named imports,
  15 client-inject ids, 0 missing) and the suite is 99/99.
- Align the new-session workspace menu with the reference plugin: hosts without a
  native directory dialog no longer show the "Add workspace" row
  (`WorkspacePickFlow` gains `requireNativeDialog`, passed only by the
  new-session page). The sidebar "＋" and section add actions keep the in-app
  directory-flow fallback, so remote/LAN clients can still add workspaces there.

## 0.8.0

- Rename the package to `@lihongxu0221/dsh-workspace-ui` so the name matches
  the workspace UI feature set and can be found by workspace/UI keywords.
- Rename the GitHub repository to `dsh-workspace-ui` and update all project
  identifiers, route prefixes, storage keys, plugin ids, CSS/DOM markers,
  documentation and tests. Existing behavior is unchanged.
- Add Plugin Manager locale metadata (`locale/en.json`, `locale/zh.json`) and
  package keywords, and prepare the `awesome-dsh-plugin` entry with the single
  category `ui`.
- Add the GitHub Actions release workflow: push to `master` validates, builds,
  bumps the patch version, publishes to npm and creates a GitHub Release.

## 0.7.1

- Rename the package to a shorter npm name so it can be published and
  installed from npm while the GitHub repository keeps its own name. All
  `cordis.patch.yml` row `name:` references and the client build script
  follow the new name.
- Upgrade the DSH client generation pinned in `devDependencies` from
  `0.2.2-rc.2` to `0.2.2-rc.3` (`@deepseek-ai/cordis` stays `^4.1.0`) and
  regenerate `pnpm-lock.yaml`.
- Rebuild `lib/client.js`, `lib/index.js` and the seven node entries against
  rc.3. No source behaviour change; `contract-check` passes (35 peers, 135
  named imports, 15 client-inject ids, 0 missing) and the suite is 86/86.

## 0.7.0

- Integrate the former `@michengai/dsh-codex-ui` capabilities into this
  plugin: composer prediction and input history, full-screen settings skin,
  theme/glass system, session-title provider, desktop titlebar menu,
  dependency management and About section, mobile-web layout, eight
  languages, workspace sections, and an optional panel navigation.
- Keep the existing workspace browser as the only owner of
  `sidebar.workspaces` and `ctx.uiWorkspace`; do not vendor the reference
  plugin's DOM takeover layer.
- Add six independent node sub-plugin entries and matching
  `cordis.patch.yml` rows.
- Add workspace sections, an optional panel nav, and matching text, toast,
  and keyboard interactions.
- Add `LICENSE-APACHE` and `THIRD_PARTY_NOTICES.md` for the Apache-2.0
  portions adapted from the reference project.
- Add `INTEGRATION.md`, a Chinese integration plan and feature comparison.
