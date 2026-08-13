---
name: steward-statusline
description: >
  Install, inspect, or remove Steward's optional Claude Code status-line badge.
  Use only when the user explicitly asks to show Steward's active mode in
  Claude's status line, compose Steward with an existing status-line command,
  check that integration, or remove it. This skill manages Claude only and
  must not alter another plugin's files, state, or configuration.
---

# Steward Status Line

Use the deterministic manager at
[`../../hooks/steward-statusline-manager.js`](../../hooks/steward-statusline-manager.js).
Resolve that path relative to this installed `SKILL.md`, then run it with Node:

```text
node <resolved-manager-path> install|status|remove
```

- Use `install` only after an explicit request. It preserves an existing
  Claude `statusLine` command and places Steward's user-owned compositor at a
  stable path under the Claude configuration directory.
- Use `status` for inspection; it changes nothing.
- Use `remove` only after an explicit request. It restores the exact prior
  `statusLine` object when Steward still owns the shared slot.
- Do not manually rewrite `settings.json` if the manager reports malformed
  JSON, a custom Steward reference, or an unsupported path. Report the error
  and leave the configuration untouched.
- Do not inspect, edit, enable, disable, or remove Ponytail or any other plugin.

After an install or removal, report the manager's result and tell the user to
restart Claude Code. The active badge is `(STEWARD:NORMAL)` or
`(STEWARD:BUILD)`; off mode emits no Steward segment.
