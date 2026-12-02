# Branch names

```
<type>/<ISSUE-ID>-<short-description>
```

| Type | Use for |
|---|---|
| `feat/` | new user-visible behaviour |
| `fix/` | bug fixes |
| `chore/` | tooling, dependencies, refactors, test-only changes |
| `doc/` | documentation only |
| `ci/` | pipeline and workflow changes |

- Lowercase kebab-case, about 50 characters at most.
- Descriptive: `fix/123-empty-list-crash`, not `fix/bug`.
- Leave out the issue ID when there is no issue.
- Keep the type in line with the PR title's type.

Never force-push a shared branch, and never push to `main` or `develop` directly.
