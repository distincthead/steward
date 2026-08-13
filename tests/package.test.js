#!/usr/bin/env node

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

test('package identity and shipped files are Steward-specific', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.name, '@distincthead/steward');
  assert.equal(pkg.private, true);
  for (const required of [
    'AGENTS.md',
    'STEWARD.md',
    'hooks/',
    'skills/',
    'pi-extension/index.js',
    'steward-mcp/index.js',
    'steward-mcp/server.js',
    'scripts/uninstall.js',
  ]) {
    assert.ok(pkg.files.includes(required), `package must include ${required}`);
  }
  assert.equal(pkg.files.some(file => file.includes('node_modules')), false);
  assert.doesNotMatch(JSON.stringify(pkg), /ponytail/i);
});
