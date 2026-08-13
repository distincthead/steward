import assert from "node:assert/strict";
import test from "node:test";

import { MODES, buildInstructions, resolveMode } from "../instructions.js";

test("resolveMode keeps supported modes", () => {
  for (const mode of MODES) assert.equal(resolveMode(mode), mode);
});

test("resolveMode falls back to an active served mode", () => {
  for (const input of ["off", "strict", "ultra", "", undefined, null]) {
    assert.ok(MODES.includes(resolveMode(input)));
  }
});

test("normal instructions contain the concise Steward kernel", () => {
  const text = buildInstructions("normal");
  assert.match(text, /STEWARD MODE ACTIVE — normal/);
  assert.match(text, /During discovery/);
  assert.match(text, /not\s+automatic stopping points/);
  assert.doesNotMatch(text, /Build mode/);
});

test("build instructions add bounded execution pressure", () => {
  const text = buildInstructions("build");
  assert.match(text, /STEWARD MODE ACTIVE — build/);
  assert.match(text, /settled architecture, scope, and acceptance criteria/);
});
