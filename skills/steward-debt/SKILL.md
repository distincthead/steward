---
name: steward-debt
description: >
  Collect deliberate steward simplification markers into a debt ledger. Use
  when the user asks for Steward debt, deferred simplifications, known ceilings,
  upgrade triggers, a shortcut ledger, or invokes steward-debt. Reads and
  reports by default; writes a ledger only when explicitly requested.
---

# Steward Debt

Search the requested scope, or the current repository by default, for source
comments beginning with `steward:`. Exclude `.git`, dependency directories,
generated output, and prose that merely documents the convention.

The preferred marker shape is:

`steward: <current ceiling>; revisit when <measurable condition>; <likely upgrade path>`

For each marker, report:

`<file>:<line> — ceiling: <limit>; trigger: <condition>; path: <upgrade>`

Group by file. Mark an entry `missing-trigger` when it has no concrete revisit
condition and `missing-path` when it gives no likely upgrade. Do not invent
missing information.

End with the marker count and the counts missing triggers or upgrade paths. If
none exist, say `No steward debt markers found.`

This skill is read-only unless the user explicitly asks to persist the ledger.
