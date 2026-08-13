#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8').replace(/\r\n/g, '\n');
}

function filesUnder(relativePath) {
  const absolute = path.join(root, relativePath);
  if (!fs.existsSync(absolute)) return [];
  const entries = fs.readdirSync(absolute, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const child = path.join(relativePath, entry.name);
    return entry.isDirectory() ? filesUnder(child) : [child];
  });
}

let failed = false;
const kernel = read('AGENTS.md');
const specification = read('STEWARD.md');
const skill = read('skills/steward/SKILL.md');

function normalized(content) {
  return content.replace(/\s+/g, ' ').toLowerCase();
}

const POLICY_INVARIANTS = [
  'minimizes accidental complexity',
  'preserve materially different',
  'smallest coherent design',
  'assurance follows consequence',
  'not automatic stopping points',
  'not line count',
];

for (const phrase of POLICY_INVARIANTS) {
  for (const [label, content] of [['AGENTS.md', kernel], ['STEWARD.md', specification]]) {
    if (!normalized(content).includes(phrase)) {
      console.error(`${label} is missing policy invariant: "${phrase}"`);
      failed = true;
    }
  }
}

if (!skill.includes('../../STEWARD.md')) {
  console.error('skills/steward/SKILL.md must route to the canonical STEWARD.md policy');
  failed = true;
}

const supportedPaths = [
  '.agents',
  '.claude-plugin',
  '.codex-plugin',
  'commands',
  'hooks',
  'pi-extension',
  'skills',
  'steward-mcp',
];
const legacyPattern = /PONYTAIL_|\.ponytail-active|\/ponytail(?:\b|:|-)|\bponytail:/i;
for (const relativePath of supportedPaths.flatMap(filesUnder)) {
  const content = read(relativePath);
  if (legacyPattern.test(content)) {
    console.error(`${relativePath} still contains a supported-surface Ponytail identifier`);
    failed = true;
  }
}

const expectedSkills = [
  'steward',
  'steward-debt',
  'steward-help',
  'steward-prune',
  'steward-statusline',
];
const actualSkills = fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true })
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(root, 'skills', entry.name, 'SKILL.md')))
  .map(entry => entry.name)
  .sort();
if (JSON.stringify(actualSkills) !== JSON.stringify(expectedSkills)) {
  console.error(`skills/ must contain only ${expectedSkills.join(', ')}; found ${actualSkills.join(', ')}`);
  failed = true;
}

if (failed) process.exit(1);
console.log('Steward kernel, full policy, skills, and supported adapter identities are aligned.');
