import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  parseStewardCommand,
  readDefaultMode,
  readQuietStartup,
  resolveSessionMode,
  writeDefaultMode,
} from "../index.js";

test("parseStewardCommand handles status, modes, and defaults", () => {
  assert.deepEqual(parseStewardCommand(""), { type: "status" });
  assert.deepEqual(parseStewardCommand("status"), { type: "status" });
  assert.deepEqual(parseStewardCommand("build"), { type: "set-mode", mode: "build" });
  assert.deepEqual(parseStewardCommand("default normal"), { type: "set-default", mode: "normal" });
  assert.deepEqual(parseStewardCommand("ultra"), { type: "invalid", reason: "invalid-mode" });
});

test("resolveSessionMode uses only Steward state and prefers the latest entry", () => {
  const entries = [
    { type: "custom", customType: "ponytail-mode", data: { mode: "ultra" } },
    { type: "custom", customType: "steward-mode", data: { mode: "normal" } },
    { type: "custom", customType: "steward-mode", data: { mode: "build" } },
  ];
  assert.equal(resolveSessionMode(entries), "build");
  assert.equal(resolveSessionMode(null, "normal"), "normal");
});

test("default mode uses an isolated Steward config path", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "steward-config-"));
  const previousXdg = process.env.XDG_CONFIG_HOME;
  const previousDefault = process.env.STEWARD_DEFAULT_MODE;
  process.env.XDG_CONFIG_HOME = tempDir;
  delete process.env.STEWARD_DEFAULT_MODE;

  const configPath = join(tempDir, "steward", "config.json");
  const ponytailPath = join(tempDir, "ponytail", "config.json");
  try {
    assert.equal(readDefaultMode(), "normal");
    assert.equal(writeDefaultMode("build"), "build");
    assert.equal(readDefaultMode(), "build");
    assert.deepEqual(JSON.parse(readFileSync(configPath, "utf8")), { defaultMode: "build" });
    assert.equal(existsSync(ponytailPath), false);
  } finally {
    if (previousXdg === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = previousXdg;
    if (previousDefault === undefined) delete process.env.STEWARD_DEFAULT_MODE;
    else process.env.STEWARD_DEFAULT_MODE = previousDefault;
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test("quiet startup resolves env over config", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "steward-quiet-"));
  const previousXdg = process.env.XDG_CONFIG_HOME;
  const previousQuiet = process.env.STEWARD_QUIET_STARTUP;
  process.env.XDG_CONFIG_HOME = tempDir;
  delete process.env.STEWARD_QUIET_STARTUP;

  try {
    const configDir = join(tempDir, "steward");
    mkdirSync(configDir, { recursive: true });
    writeFileSync(join(configDir, "config.json"), JSON.stringify({ quietStartup: true }));
    assert.equal(readQuietStartup(), true);
    process.env.STEWARD_QUIET_STARTUP = "false";
    assert.equal(readQuietStartup(), false);
  } finally {
    if (previousXdg === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = previousXdg;
    if (previousQuiet === undefined) delete process.env.STEWARD_QUIET_STARTUP;
    else process.env.STEWARD_QUIET_STARTUP = previousQuiet;
    rmSync(tempDir, { recursive: true, force: true });
  }
});
