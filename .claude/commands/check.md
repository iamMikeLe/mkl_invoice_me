---
description: Run the quality gate - every check the project has, in order - stopping at the first failure.
---

# /check

Run each check in this order. Stop at the first non-zero exit and report it.

1. `npm run typecheck` - on failure print `FAILED: type check` and the errors, then stop.
2. `npm run build` - on failure print `FAILED: build` and the errors, then stop.

There are no tests or linter yet; print `lint: none yet` and `tests: none yet` after the checks. When
they're added, their commands join this list. Don't run `npm run dist` or `npm run dist:mac`: they
package and sign the app.

If all pass, print `QUALITY GATE: CLEAN` followed by each check's name with a ✓.
