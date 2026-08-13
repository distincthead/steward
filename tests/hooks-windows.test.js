#!/usr/bin/env node

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const root = path.join(__dirname, '..');
const hooksPath = path.join(root, 'hooks', 'hooks.json');
const hookScript = /hooks[\\/]([\w.-]+\.(?:js|mjs|cjs|ps1|sh))/;
const posixOnly = /\bcommand\s+-v\b|&&|\|\||>\/dev\/null|2>&1/;

function commandHooks() {
  const config = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
  return Object.values(config.hooks).flat().flatMap(entry => entry.hooks);
}

test('hook commands are cross-platform and reference shipped scripts', () => {
  for (const hook of commandHooks()) {
    assert.equal(hook.commandWindows, undefined);
    assert.match(hook.command, /^node\s+/);
    assert.doesNotMatch(hook.command, posixOnly);
    assert.doesNotMatch(hook.command, /(^|\s)exec\s/);
    const match = hook.command.match(hookScript);
    assert.ok(match, `cannot find hook script in ${hook.command}`);
    assert.ok(fs.existsSync(path.join(root, 'hooks', match[1])));
  }
});

test('mode tracker exits when stdin remains open', async () => {
  const child = spawn(process.execPath, [path.join(root, 'hooks', 'steward-mode-tracker.js')], {
    stdio: ['pipe', 'ignore', 'ignore'],
  });
  const code = await new Promise((resolve, reject) => {
    const guard = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('mode tracker hung on open stdin'));
    }, 3000);
    child.on('exit', value => { clearTimeout(guard); resolve(value); });
    child.on('error', reject);
  });
  assert.equal(code, 0);
});

test('Claude points at hooks.json and Codex uses default hook discovery', () => {
  const claude = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'plugin.json')));
  const codex = JSON.parse(fs.readFileSync(path.join(root, '.codex-plugin', 'plugin.json')));
  assert.equal(claude.hooks, './hooks/hooks.json');
  assert.equal(codex.hooks, undefined);
  assert.ok(fs.existsSync(hooksPath));
});
