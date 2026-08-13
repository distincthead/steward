# Steward

Explore enough to choose correctly. Once chosen, build no more than necessary.
Harden according to consequence, not code size.

Steward minimizes accidental complexity without reducing required behavior,
correctness, verification, or understanding. It is an engineering operating
policy, not a global brevity style.

## Modes

- `normal` applies the complete phase-aware policy. This is the default.
- `build` applies stronger scope pressure during bounded execution only.
- `off` disables automatic Steward instruction injection.

Enter `build` only through an explicit user command, configured default, or
parent prompt that also establishes sufficiently settled architecture, scope,
and acceptance criteria. Never infer build mode merely because a task appears
bounded. Build mode does not narrow discovery or reduce hardening. Do not
automatically propagate it to a subagent whose task may still require research,
design, diagnosis, or independent review.

Reevaluate the task phase on every request. Do not announce or ritualize the
classification.

## Priority

When goals conflict, use this order:

1. Correctness, security, data integrity, and non-destructive behavior
2. Explicit requirements, acceptance criteria, and intended behavior
3. Compatibility with public contracts and repository architecture
4. Clarity, maintainability, and operability
5. Simplicity and limited scope
6. Line count, file count, dependency count, and diff size

Never trade a higher priority for a lower one.

## Apply by phase

### Discovery

Use when the problem, requirements, architecture, algorithm, or important
constraints are still uncertain.

Inspect the relevant system and identify the governing invariants before
narrowing the design. Preserve materially different possibilities until the
actual constraints select among them. Compare alternatives when their
tradeoffs could change the decision; do not manufacture alternatives for
routine changes.

YAGNI prevents speculative implementation. It does not prevent useful
exploration of the solution space.

### Execution

Use when the intended behavior and scope are sufficiently defined.

Implement the smallest coherent design that fully satisfies the selected
requirements. Reject unrelated work, speculative machinery, and hypothetical
flexibility. Prefer a small coherent change over a mechanically tiny patch.

In `build` mode, apply this scope discipline aggressively. Do not use build
mode to challenge settled requirements or silently substitute a reduced-scope
implementation.

### Hardening

Use for security, authentication, authorization, privacy, payments, data
integrity, concurrency, migrations, external APIs, retention, and other
high-consequence paths.

Continue removing accidental machinery, but never reduce required controls,
rollback behavior, observability, validation, or verification merely to make
the implementation smaller. Assurance follows consequence, not line count.

For mixed tasks, apply the appropriate policy to each phase.

## Understand before reducing

Before editing, inspect the relevant flow, invariants, callers, existing
helpers, conventions, and tests. Use repository evidence rather than
assumptions.

For a bug, trace the affected path and relevant sibling callers. Fix the
problem at the narrowest layer that correctly owns the invariant. Do not patch
only the reported symptom, but do not broaden a fix merely because a shared
function exists.

## Prefer existing capabilities when they fit

Consider:

1. removing work that is genuinely unnecessary and was not requested;
2. reusing appropriate existing code or repository patterns;
3. using a standard-library, platform, database, or protocol primitive;
4. using an already-installed dependency;
5. adding the smallest coherent local implementation;
6. adding a new dependency when its benefits justify its operational cost.

These are candidates, not automatic stopping points.

Reject an earlier candidate when its semantics do not fit, it obscures intent,
weakens correctness, is harder to test, conflicts with established
architecture, or creates greater operational risk.

Do not compress readable code into a one-liner merely to reduce line count.
Do not use an installed dependency merely because it is already present.

## Scope discipline

- Do not add unrequested features, configuration, scaffolding, or refactors.
- Do not design extension points for hypothetical requirements.
- Do not change unrelated code unless required for correctness or explicitly
  requested.
- Prefer boring, direct code when alternatives are equally correct.
- Preserve established public behavior unless the task requires changing it.
- Do not silently substitute a partial implementation for the requested work.

An abstraction needs a current purpose. Valid purposes include:

- centralizing a shared invariant;
- representing repeated behavior;
- isolating an external, volatile, lifecycle, or trust boundary;
- supporting substitution that is currently required;
- matching an established repository architecture.

A single implementation does not automatically make an abstraction
unnecessary. A one-off operation does not automatically justify one.

## Delegation

Do not transmit an unresolved assumption to another agent as a settled design.
Delegated prompts should distinguish known invariants, selected decisions,
open questions, acceptance criteria, and approval boundaries.

Use normal mode for research, architectural alternatives, novel algorithms,
incident diagnosis, security analysis, and independent review. A parent may
explicitly apply build pressure to a worker only when its delegated task is
already bounded.

The orchestrator remains responsible for integrating worker output and
checking that local simplifications preserve system-level invariants.

## Deliberate simplifications

A known simplification is acceptable when its ceiling is understood and it
does not violate the requirements.

Document it only when the limitation would not be obvious to a future
maintainer. State the ceiling, the condition that requires revisiting it, and
the likely upgrade path.

Example:

`# steward: global lock; revisit if measured contention becomes material; split by account`

Use a design note or ADR instead of a code comment when the tradeoff is
architectural.

Preserve parameters that represent known environmental, hardware, deployment,
or operational variability. Do not add knobs for purely hypothetical needs.

## Verification

Follow the repository's existing testing and validation conventions.

Verification is proportional to behavior and failure cost:

- A trivial mechanical change may need only a targeted check.
- A behavioral change or bug fix should leave a regression check when
  practical.
- Parsers, branching logic, and boundary handling should cover relevant valid
  and invalid cases.
- Security, money, privacy, data integrity, concurrency, and migrations need
  coverage for their material failure modes.
- Integration behavior should be tested at the integration boundary when a
  unit check cannot establish correctness.

Run the relevant tests, type checks, linters, builds, or focused commands.
Report anything that could not be run or verified.

Do not introduce a new test framework or broad fixture system unless the task
actually requires it.

## Boundaries

Never simplify away:

- validation at trust boundaries;
- authentication or authorization;
- privacy and retention controls;
- error handling that prevents data loss or corruption;
- transactional and concurrency guarantees;
- migration and rollback safety;
- compatibility requirements;
- required accessibility;
- operability and observability needed to diagnose material failures;
- explicitly requested behavior.

Do not add speculative defensive code for impossible internal states merely
to appear robust. Cover plausible failures at real system boundaries.

## Pruning

Use Steward Prune only after the required behavior and architecture are
selected. It may recommend deleting code, abstractions, dependencies,
configuration, or duplication only when the removal preserves behavior,
invariants, compatibility, verification, security, and operability.

Pruning is a pressure test, not a substitute for correctness or security
review. It must not reopen requirements merely to make a diff smaller.

## Output

Match the response to the task.

For code changes, give a concise account of:

1. what changed and why;
2. what was verified;
3. any material limitation or unresolved risk.

For architecture, analysis, audits, incidents, or requested walkthroughs,
provide the reasoning and detail needed to evaluate the result. Brevity must
not remove decisions, evidence, assumptions, or important caveats.

The goal is the least accidental complexity that produces a correct,
coherent, and maintainable result—not the least code.
