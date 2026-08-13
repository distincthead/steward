import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import stewardExtension from "../index.js";

function createHarness() {
  const events = new Map();
  const commands = new Map();
  const appendedEntries = [];
  const sentUserMessages = [];
  const pi = {
    on(name, handler) { events.set(name, handler); },
    registerCommand(name, options) { commands.set(name, options); },
    appendEntry(customType, data) { appendedEntries.push({ customType, data }); },
    sendUserMessage(text, options) { sentUserMessages.push({ text, options }); },
  };
  stewardExtension(pi);
  return { events, commands, appendedEntries, sentUserMessages };
}

function context(overrides = {}) {
  return {
    isIdle: () => true,
    sessionManager: { getEntries: () => [] },
    ui: { notify() {} },
    ...overrides,
  };
}

function withConfig(fn) {
  const tempDir = mkdtempSync(join(tmpdir(), "steward-pi-"));
  const previousXdg = process.env.XDG_CONFIG_HOME;
  const previousHide = process.env.STEWARD_HIDE_STATUS;
  process.env.XDG_CONFIG_HOME = tempDir;
  delete process.env.STEWARD_HIDE_STATUS;
  return Promise.resolve().then(fn).finally(() => {
    if (previousXdg === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = previousXdg;
    if (previousHide === undefined) delete process.env.STEWARD_HIDE_STATUS;
    else process.env.STEWARD_HIDE_STATUS = previousHide;
    rmSync(tempDir, { recursive: true, force: true });
  });
}

test("extension registers only Steward commands", () => {
  const { commands } = createHarness();
  assert.deepEqual([...commands.keys()].sort(), [
    "steward",
    "steward-debt",
    "steward-help",
    "steward-prune",
  ]);
});

test("build mode persists in the session and adds bounded build guidance", async () => withConfig(async () => {
  const { commands, events, appendedEntries } = createHarness();
  const ctx = context();
  await events.get("session_start")({}, ctx);
  await commands.get("steward").handler("build", ctx);

  assert.deepEqual(appendedEntries.at(-1), {
    customType: "steward-mode",
    data: { mode: "build" },
  });
  const result = await events.get("before_agent_start")({ systemPrompt: "BASE" }, ctx);
  assert.match(result.systemPrompt, /STEWARD MODE ACTIVE — build/);
  assert.match(result.systemPrompt, /settled architecture, scope, and acceptance criteria/);
}));

test("normal injection is concise and guards a missing base prompt", async () => withConfig(async () => {
  const { events } = createHarness();
  const ctx = context();
  await events.get("session_start")({}, ctx);

  for (const event of [undefined, null, {}]) {
    const result = await events.get("before_agent_start")(event, ctx);
    assert.match(result.systemPrompt, /STEWARD MODE ACTIVE — normal/);
    assert.doesNotMatch(result.systemPrompt, /undefined/);
  }
}));

test("session restore ignores Ponytail entries", async () => withConfig(async () => {
  const { events } = createHarness();
  const ctx = context({
    sessionManager: {
      getEntries: () => [
        { type: "custom", customType: "ponytail-mode", data: { mode: "ultra" } },
        { type: "custom", customType: "steward-mode", data: { mode: "build" } },
      ],
    },
  });
  await events.get("session_start")({}, ctx);
  const result = await events.get("before_agent_start")({ systemPrompt: "BASE" }, ctx);
  assert.match(result.systemPrompt, /STEWARD MODE ACTIVE — build/);
}));

test("specialist commands delegate to matching skills", async () => {
  const { commands, sentUserMessages } = createHarness();
  const ctx = context();
  await commands.get("steward-prune").handler("src", ctx);
  await commands.get("steward-debt").handler("", ctx);
  await commands.get("steward-help").handler("", ctx);
  assert.deepEqual(sentUserMessages.map(entry => entry.text), [
    "/skill:steward-prune src",
    "/skill:steward-debt",
    "/skill:steward-help",
  ]);
});

test("stop steward disables injection without responding to Ponytail commands", async () => withConfig(async () => {
  const { commands, events } = createHarness();
  const ctx = context();
  await events.get("session_start")({}, ctx);
  await events.get("input")({ text: "stop ponytail", source: "interactive" }, ctx);
  assert.match((await events.get("before_agent_start")({}, ctx)).systemPrompt, /STEWARD MODE ACTIVE/);

  await events.get("input")({ text: "stop steward", source: "interactive" }, ctx);
  assert.equal(await events.get("before_agent_start")({}, ctx), undefined);

  await commands.get("steward").handler("normal", ctx);
  assert.match((await events.get("before_agent_start")({}, ctx)).systemPrompt, /STEWARD MODE ACTIVE — normal/);
}));

test("status indicator uses Steward identity and can be hidden", async () => withConfig(async () => {
  const { events } = createHarness();
  const writes = [];
  const ctx = context({
    ui: {
      notify() {},
      setStatus: (key, text) => writes.push({ key, text }),
      theme: { fg: (_color, text) => text },
    },
  });
  await events.get("session_start")({}, ctx);
  await events.get("agent_start")({}, ctx);
  assert.equal(writes.at(-1).key, "steward");
  assert.match(writes.at(-1).text, /steward:.*NORMAL/);

  process.env.STEWARD_HIDE_STATUS = "1";
  const hidden = createHarness();
  const hiddenWrites = [];
  const hiddenContext = context({
    ui: {
      notify() {},
      setStatus: (key, text) => hiddenWrites.push({ key, text }),
      theme: { fg: (_color, text) => text },
    },
  });
  await hidden.events.get("session_start")({}, hiddenContext);
  assert.deepEqual(hiddenWrites, []);
}));

test("config hideStatus suppresses only the indicator", async () => withConfig(async () => {
  const configDir = join(process.env.XDG_CONFIG_HOME, "steward");
  mkdirSync(configDir, { recursive: true });
  writeFileSync(join(configDir, "config.json"), JSON.stringify({ hideStatus: true }));
  const { events } = createHarness();
  const writes = [];
  const ctx = context({
    ui: {
      notify() {},
      setStatus: (key, text) => writes.push({ key, text }),
      theme: { fg: (_color, text) => text },
    },
  });
  await events.get("session_start")({}, ctx);
  assert.deepEqual(writes, []);
  assert.match((await events.get("before_agent_start")({}, ctx)).systemPrompt, /STEWARD MODE ACTIVE/);
}));
