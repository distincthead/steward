#!/usr/bin/env node

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const piSource = fs.readFileSync(path.join(root, 'pi-extension', 'index.js'), 'utf8');
const commands = [...piSource.matchAll(/registerCommand\(["']([\w-]+)["']/g)].map(match => match[1]);

test('Pi registers the supported Steward command set', () => {
  assert.deepEqual(commands.sort(), ['steward']);
  for (const specialist of ['steward-prune', 'steward-debt', 'steward-help']) {
    assert.match(piSource, new RegExp(`"${specialist}"`));
  }
});

test('every supported command ships a Claude command file and skill', () => {
  const expected = [
    'steward',
    'steward-prune',
    'steward-debt',
    'steward-statusline',
    'steward-help',
  ];
  for (const name of expected) {
    assert.ok(fs.existsSync(path.join(root, 'commands', `${name}.toml`)), `missing command ${name}`);
    assert.ok(fs.existsSync(path.join(root, 'skills', name, 'SKILL.md')), `missing skill ${name}`);
  }
});

test('obsolete gain, review, and audit commands are not shipped', () => {
  for (const name of ['steward-gain', 'steward-review', 'steward-audit', 'ponytail-gain']) {
    assert.equal(fs.existsSync(path.join(root, 'commands', `${name}.toml`)), false);
  }
});
