# PR titles

Same format as commit messages:

```
<type>: <description> [<ISSUE-ID>]
```

This matters most for squash merges: the PR title becomes the commit on the target branch, so a vague
title stays in the history for good.

Examples:

```
feat: Rename a saved report inline [42]
fix: Footer shows the wrong item count [57]
chore: Move lint to the flat config
ci: Run the quality gate on pull requests
```
