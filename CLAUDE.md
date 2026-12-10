# Darts app

Konsti's darts tracker PWA: Vite + React + TypeScript, Cloudflare Worker + D1, local-first (game in localStorage, outbox sync).

## UI work: follow the design system
Before touching anything under `src/ui/`, read `docs/design/CONVENTIONS.md`. In short:
- Screens compose parts from `src/ui/ds/` (atoms → molecules → components → templates). No raw `<button>`/`<input>`/`<table>`, no one-off CSS, no hex colours outside `src/ui/ds/tokens.css`.
- Missing a part? Add it to `ds/` and reuse it.
- Icons are functions, images are identities. Selection = fill, no checkmarks.
- Fixed placement: ← top left, Quit red top right with a confirm sheet, one main action at the bottom, Undo below the input pad, autosave (Save only in edit sheets).
- Guard tests in `tests/ui/ds/` enforce this; don't weaken them to make a change pass.

## Commands
- `npm test` (Vitest) · `npm run typecheck` · `npm run build`
- Game rules live in `src/domain/` as pure replay functions with tests; write the test first.
