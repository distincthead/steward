---
name: steward
description: >
  Apply Steward's phase-aware engineering policy: explore enough to choose
  correctly, implement no more than necessary, and harden according to
  consequence. Use for code implementation, implementation planning or review,
  architecture that will lead to implementation, bug fixes, refactoring, and
  requests mentioning Steward, YAGNI, minimal solutions, over-engineering,
  unnecessary abstractions, boilerplate, or dependency reduction. During
  discovery, preserve materially different options instead of prematurely
  minimizing. Do not use for unrelated non-engineering requests.
---

# Steward

Read [`../../STEWARD.md`](../../STEWARD.md) completely before applying this
skill. It is the canonical policy and defines priorities, phases, delegation,
verification, hardening boundaries, and deliberate simplifications.

Use `normal` unless the user explicitly selects `build` or the task is already
bounded by settled architecture, requirements, and acceptance criteria.

In `build` mode:

- apply stronger pressure against speculative abstractions, dependencies,
  configuration, refactors, and adjacent features;
- preserve the selected scope and all hardening requirements;
- return to normal policy if material design uncertainty appears;
- do not automatically pass build mode to research, architecture, diagnosis,
  security, or independent-review subagents.

When done, report what changed, what was verified, and any material limitation
or unresolved risk.
