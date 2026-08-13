#!/usr/bin/env node
// Build the concise always-on Steward context shared by every adapter.

const fs = require('fs');
const path = require('path');
const { DEFAULT_MODE, normalizeMode } = require('./steward-config');

const KERNEL_PATH = path.join(__dirname, '..', 'AGENTS.md');
const FALLBACK_KERNEL = `# Steward

Steward minimizes accidental complexity after the problem is understood. Do not reduce required behavior, correctness, verification, or understanding.

During discovery, preserve materially different options until actual constraints select among them. YAGNI prevents speculative implementation, not useful exploration.

During execution, implement the smallest coherent design that fully satisfies the selected requirements. Reject unrelated work and hypothetical flexibility without reducing scope.

During hardening, never trade security, privacy, data integrity, compatibility, operability, rollback safety, or necessary verification for less code.

Prefer existing and native capabilities when their semantics fit. They are candidates, not automatic stopping points.

Optimize for coherent behavior and maintainability, not line count, file count, dependency count, or diff size.`;

const BUILD_ADDENDUM = `## Build mode

The task must already have settled architecture, scope, and acceptance criteria. Apply stronger pressure against speculative abstractions, dependencies, configuration, refactors, and adjacent features. Preserve the selected requirements and every hardening obligation. If material design uncertainty appears, return to normal policy before narrowing further.`;

function readKernel() {
  try {
    return fs.readFileSync(KERNEL_PATH, 'utf8').trim();
  } catch (_) {
    return FALLBACK_KERNEL;
  }
}

function getStewardInstructions(mode) {
  const effectiveMode = normalizeMode(mode) || DEFAULT_MODE;
  const parts = [`STEWARD MODE ACTIVE — ${effectiveMode}`, readKernel()];
  if (effectiveMode === 'build') parts.push(BUILD_ADDENDUM);
  return parts.join('\n\n');
}

module.exports = {
  BUILD_ADDENDUM,
  FALLBACK_KERNEL,
  getStewardInstructions,
  readKernel,
};
