# PR descriptions

```markdown
## Summary
- What changed and why (2-5 bullets)
- Modules touched
- Migration or breaking-change notes, if any
- Closes #<issue>

## How to test
Copy-paste commands, run from the repo root, so a reviewer can follow them without looking
anything up: check out the PR, install, start what the change needs (against temporary data, on a
free port), then what to open or click.
1. `gh pr checkout <number> && npm install` - expected: installs cleanly
2. `npm run typecheck && npm run build` - expected: both pass
3. <what to do> - expected: <result>
Edge cases: <...>
Keyboard and accessibility (UI changes): <...>

## Large files
None. <Or: each code file over 300 lines and why it stays whole.>

## Checklist
### Errors
- [ ] A failure shows the user a clear message
- [ ] A failure leaves data consistent (no partial writes)

### UI (if the change has one)
- [ ] Works at narrow widths; no overflowing text
- [ ] Works with the keyboard, with visible focus

### Invoice Me
- [ ] The invoice preview and the exported PDF keep the A4 layout
- [ ] Totals, VAT per rate and the QR Platba code are correct for the example template
- [ ] `templates.json` and `invoices.json` from the previous version still load
- [ ] No real personal or company details in code, tests or the PR

## Follow-ups
- <anything deliberately left out>
```

Tick every item: the ones you checked, and the ones that don't apply as
`[x] <item> - N/A: <reason>`, keeping the item's text. An
unticked item means "not done", and a reviewer treats it as missing.
