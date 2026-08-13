---
name: steward-help
description: >
  Show the Steward modes, commands, supported surfaces, configuration, and
  relationship to Steward Prune. Use when the user asks how to use Steward,
  what its commands or modes are, how build mode differs from normal, how to
  disable it, or invokes steward-help. One-shot reference; changes no state.
---

# Steward Help

Display this compact reference without changing mode or configuration.

## Modes

| Mode | Command | Meaning |
|------|---------|---------|
| Normal | `/steward normal` | Complete phase-aware engineering policy. Default. |
| Build | `/steward build` | Stronger scope discipline for bounded execution only. |
| Off | `/steward off` | Disable automatic instruction injection. |

`/steward` reports the current mode. `stop steward` also disables it.

Build mode does not reduce hardening and is not automatically propagated to
subagents. Use normal mode for discovery, architecture, research, diagnosis,
security work, and independent review.

## Skills

- `steward`: full engineering policy.
- `steward-prune`: one-shot post-implementation complexity review.
- `steward-debt`: inventory deliberate `steward:` simplifications.
- `steward-statusline`: explicitly install, inspect, or remove Claude's
  optional `(STEWARD:MODE)` badge without replacing another plugin.
- `steward-help`: this reference.

## Claude status line

Use `/steward-statusline install|status|remove`. Installation is opt-in,
composes with the existing shared status-line command, and is reversible.

## Configuration

Set `STEWARD_DEFAULT_MODE=normal|build|off`, or write:

```json
{ "defaultMode": "normal" }
```

to `~/.config/steward/config.json` (Windows:
`%APPDATA%\steward\config.json`). Environment configuration takes priority.

Supported surfaces: Claude, Codex, Pi, MCP, and generic `AGENTS.md` consumers.
