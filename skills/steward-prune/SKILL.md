---
name: steward-prune
description: >
  Run a bounded post-implementation review for safely removable accidental
  complexity. Use when requirements and architecture are already selected and
  the user asks to prune, simplify, de-slop, remove over-engineering, reduce
  dependencies, audit a diff or repository for bloat, or invokes
  steward-prune. Produces a ranked report by default and applies fixes only
  when explicitly requested.
---

# Steward Prune

Assume the required behavior and architecture are selected. Find code,
abstractions, dependencies, configuration, indirection, and duplication that
can be removed or replaced without weakening behavior, invariants,
compatibility, verification, security, privacy, accessibility, or operability.

Do not reopen requirements merely to make the diff smaller. Do not treat a
single implementation, multi-file change, dependency, configuration value, or
test as waste without evidence that its current purpose is unnecessary.

## Review

1. Establish the target: use the current diff by default, or the named files or
   repository when the user specifies them.
2. Read enough surrounding code, callers, tests, and configuration to identify
   each construct's current purpose.
3. Verify that a proposed removal preserves the relevant contracts and failure
   behavior.
4. Rank findings by avoidable maintenance or operational cost, then confidence.
5. Report only actionable findings. Apply them only when asked.

Useful categories include:

- dead behavior or flexibility with no current consumer;
- duplicated logic whose shared invariant has a clear owner;
- wrappers or layers that add no semantics;
- hand-rolled behavior correctly covered by a fitting standard or platform
  primitive;
- dependencies whose used behavior is smaller and clearer locally;
- configuration for values that are not actually variable;
- abstractions whose claimed boundary is not present in the current system.

## Output

For each finding, give:

`<location>: <what can be removed>. <safe replacement>. Evidence: <why its current purpose is unnecessary>.`

Keep findings concise but include enough evidence to evaluate the deletion.
Do not estimate net lines saved; textual size is not the objective.

If nothing can be removed safely, say `No safe pruning findings.`

End with material verification needed if the user chooses to apply the
findings. Keep correctness and security review distinct: pruning must respect
them, but it does not replace them.
