# Commit messages

```
<type>: <description> [<ISSUE-ID>]
```

- **Type**: `feat`, `fix`, `doc`, `chore` or `ci` (see `branch-naming.md`).
- **Description**: sentence case, no trailing period, at most 72 characters, describing the change at
  the feature level rather than listing files.
- **Issue ID**: in square brackets when there is one; left out otherwise.
- **Body** (optional): a blank line, then why the change was made, wrapped at 100 characters.

```
fix: Keep the footer at the bottom of short lists [123]

The layout used a fixed height, so the footer floated up when the list
had fewer items than fit on screen.
```

Don'ts:
- Don't stage with `git add -A` or `git add .`; name the files.
- Don't skip hooks with `--no-verify`.
- Don't amend a commit that's already pushed.
