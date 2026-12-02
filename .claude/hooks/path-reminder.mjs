#!/usr/bin/env node
// PostToolUse hook on Write|Edit: after Claude edits a file under a boundary folder, it adds that
// folder's rule to Claude's context. It never blocks.
//
// Claude Code doesn't show Claude the stderr of a hook that exits 0, so the reminder is returned as
// JSON in hookSpecificOutput.additionalContext, which Claude does see.

const REMINDERS = [
    { path: "electron/types.ts", rule: "Stored types: give new or changed fields a default in electron/normalize.ts. A channel change also needs electron/main.ts and electron/preload.ts." },
    { path: "electron/main.ts", rule: "A new or changed IPC channel also needs electron/preload.ts and ElectronAPI in electron/types.ts. Write data files through writeJson." },
    { path: "src/invoice.css", rule: "This styles the exported PDF: check the @media print rules and the A4 layout." },
];

let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
    let filePath = "";
    try {
        filePath = JSON.parse(input).tool_input?.file_path ?? "";
    } catch {
        process.exit(0);
    }
    const rules = REMINDERS.filter(({ path }) => filePath.includes(path)).map(({ rule }) => rule);
    if (rules.length === 0) process.exit(0);
    const output = {
        hookSpecificOutput: {
            hookEventName: "PostToolUse",
            additionalContext: `Reminder for ${filePath}: ${rules.join(" ")}`,
        },
    };
    process.stdout.write(JSON.stringify(output));
});
