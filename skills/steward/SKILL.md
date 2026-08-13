---
name: steward
description: >
  Apply Steward's full phase-aware engineering specification when a task
  requires choosing among materially different designs, balancing simplicity
  against correctness or consequence-proportional hardening, delegating
  unsettled work, interpreting a deliberate simplification, resolving
  ambiguity in the injected kernel, or when the user explicitly invokes
  Steward. For routine bounded implementation, rely on the injected kernel
  unless the active mode, user, or parent prompt explicitly selects build; use
  the specialist skills for pruning and debt. Do not use for unrelated
  non-engineering requests.
---

# Steward

Read [`../../STEWARD.md`](../../STEWARD.md) completely before applying this
skill. It is the canonical policy and defines priorities, phases, delegation,
verification, hardening boundaries, and deliberate simplifications.

Use `normal` by default. Apply `build` only when the active runtime mode, user,
or parent prompt explicitly selects it and marks the relevant architecture,
scope, and acceptance criteria as settled. Do not infer build mode merely
because a task appears bounded.

In `build` mode:

- apply stronger pressure against speculative abstractions, dependencies,
  configuration, refactors, and adjacent features;
- preserve the selected scope and all hardening requirements;
- return to normal policy if material design uncertainty appears;
- do not automatically pass build mode to research, architecture, diagnosis,
  security, or independent-review subagents.

When done, report what changed, what was verified, and any material limitation
or unresolved risk.
