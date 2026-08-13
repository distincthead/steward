#!/usr/bin/env node

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

test('root test covers policy, versions, Pi, and MCP', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.match(pkg.scripts.test, /check-policy-copies\.js/);
  assert.match(pkg.scripts.test, /check-versions\.js/);
  assert.match(pkg.scripts.test, /node --test tests\/\*\.test\.js/);
  assert.match(pkg.scripts.test, /npm test --prefix pi-extension/);
  assert.match(pkg.scripts.test, /npm test --prefix steward-mcp/);
});

test('CI installs locked Steward MCP dependencies before tests', () => {
  const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'test.yml'), 'utf8');
  assert.match(workflow, /npm ci --prefix steward-mcp/);
  assert.ok(workflow.indexOf('npm ci --prefix steward-mcp') < workflow.indexOf('npm test'));
});
