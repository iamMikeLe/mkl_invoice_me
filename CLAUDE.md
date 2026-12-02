# Invoice Me

An Electron desktop app for Czech freelancers to create invoices from reusable templates, with numbering
series, optional VAT, a QR Platba payment code, PDF export and an invoice history. Electron, React 19,
TypeScript, Vite.

## Commands

- `npm install` - install dependencies
- `npm run dev` - run the app locally (reads and writes the real app data; see Workflow)
- `npm run typecheck` - type check (app and Vite config)
- `npm run build` - type check the app and build renderer and main process, without packaging
- `npm run typecheck && npm run build` - all of the above in order; must pass before a PR (the
  `/check` command runs it)

There are no tests or linter yet. Once they're added, their commands join the list above.
`npm run dist` and `npm run dist:mac` package and sign the app; don't use them as checks.

## Structure

```text
electron/
  main.ts            window, data storage (JSON in the app data folder) and IPC handlers
  preload.ts         the contextBridge API exposed to the renderer as window.electronAPI
  types.ts           types shared by main process, preload and renderer, including ElectronAPI
  normalize.ts       fills in fields added later, so older stored JSON keeps working
  defaultTemplate.ts the made-up example template used on first launch
src/
  components/        form, preview, history details, sidebar
  lib/               pure logic: formatting, totals and VAT, numbering patterns (format.ts), QR Platba
  app.css            app styles
  invoice.css        the A4 invoice, including the print styles used for the PDF
local/               git-ignored; your real details (never read it)
build/, public/, scripts/  app icon and the script that renders it
docs/                README screenshots
```

## Conventions

- Spell names out (`navigation`, not `nav`); common terms like `id`, `url` and short-lived locals are fine.
- No `utils` / `helpers` dumping grounds. A helper with one caller lives in the file that uses it.
- Use the type system the language offers; don't silence the type checker or linter without a
  one-line reason.
- `local/` is git-ignored, so your real supplier and customer details never reach the repository.
  Never read, copy or quote files in `local/`, and never put real names, IČO, DIČ or bank accounts in
  code, tests or fixtures. Use `electron/defaultTemplate.ts` for example data.
- `src/` reaches files, dialogs and storage only through `window.electronAPI`, and imports only types
  from `electron/`. Keep `nodeIntegration: false` and `contextIsolation: true`.
- A new or changed IPC channel updates `electron/main.ts`, `electron/preload.ts` and `ElectronAPI` in
  `electron/types.ts` together, before the UI that uses it.
- Stored data (`templates.json`, `invoices.json`) must keep loading after a change: a new or changed
  field in a stored type gets a default in `electron/normalize.ts`.
- Data files are written through `writeJson` in `electron/main.ts` (temp file, then rename).
- Examples to match: pure logic in `src/lib/qrPlatba.ts`, a component in
  `src/components/InvoiceDetails.tsx`, a stored-format upgrade in `electron/normalize.ts`.
- Named exports only (config files excepted).
- Strict TypeScript: no `any`, no `as` casts except `as const` (partial mocks in tests excepted), no
  `@ts-ignore` / `@ts-expect-error` without a one-line reason.
- Components stay presentational where the project separates them; data from the main process is
  loaded in `App.tsx` or a hook, not inside presentational components.
- `useMemo` / `useCallback` only for measurably expensive work or memoized children.
- Styling is plain global CSS: app styles in `src/app.css`, the invoice and its print layout in
  `src/invoice.css`.

## Branches and commits

- Never commit or push to `main`. All work goes through PRs against `develop`.
- Branch, commit and PR title formats: `.claude/templates/git/`.
- Never force-push, never skip hooks, never amend a pushed commit.

## Workflow

- One task, one branch in its own worktree, one PR.
- Read the closest existing example of what you're adding before writing it, and match its shape.
- Ask about blocking questions instead of guessing. Only an explicit approval starts the work.
- Merging is always mine. Nothing is ever pushed to `main` or `develop` directly.
- Report real results. Never say a check passed unless you ran it and saw it pass.
- Running the app: `npm run dev` reads and writes my real templates and invoices in the app data
  folder, so don't start it without asking. Verify through tests and the type check instead. Stop every
  process you started before you report, and never stop a process you didn't start.
- Single tasks run through `/work-on`: structural changes get a plan from the `architect` agent;
  the `implementer` builds; the `task-reviewer` reviews with `review-rules`, at most 3 rounds.
  Commit, push and PR only after my reply at each checkpoint.
- Sprints run through `/backlog`, `/plan-waves` and `/deliver`: one `wave-implementer` per issue,
  reviewed by the `wave-reviewer` with `review-rules`, at most 2 rounds. Wave-implementers commit, push
  their own task branch and open draft PRs without asking; comments on issues and PRs follow
  `/deliver`.

## Tests

- Tests sit next to the file they test, following the project's naming (`foo.ts` -> `foo.test.ts`).
- New logic gets a test for the main path and at least one edge or failure case.
- Test behaviour through the public interface, not implementation details.
- Layers:
  - unit: pure logic only (`src/lib/`: money and dates, totals and VAT, numbering patterns, QR
    Platba; `electron/normalize.ts`);
  - renderer: components through Testing Library by roles, labels and text, with
    `window.electronAPI` mocked at the boundary;
  - end-to-end: none yet; a small smoke suite would be its own task, not part of every PR.
- Test data comes from made-up values like `electron/defaultTemplate.ts`, never from `local/`.
- jsdom doesn't apply CSS, so purely visual states and the A4 print layout are checked by eye, not
  asserted in unit tests.
- Per feature: one test for the main success case and one for failure or an edge case. No snapshots,
  no tests of internal calls, no coverage targets.
- Never weaken, skip or delete a test to make it pass.

## Size

- The smallest change that fully solves the issue. No refactors outside it; list them as follow-ups.
- Aim for files around 100-150 lines.
- No code file (source, tests and styles alike) over 300 lines. Split it by responsibility. If
  there's a good reason to keep it whole (a list, a generated table), put a `large-file: <reason>`
  comment on its first line, in the file's comment syntax, and repeat the reason in the PR.
  A hook blocks commits and PRs that break this.

## Writing

- Docs, comments and PR text are short, plain and written for the team working on this product.
- Write about the product, not about how the work was organised.
