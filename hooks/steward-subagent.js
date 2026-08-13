#!/usr/bin/env node
// Inject Steward into subagents. Parent build mode intentionally becomes
// normal mode here: a delegated task must establish its own bounded scope
// before receiving aggressive build pressure.

const { getStewardInstructions } = require('./steward-instructions');
const { readMode, writeHookOutput } = require('./steward-runtime');

const parentMode = readMode();
if (!parentMode || parentMode === 'off') process.exit(0);

const subagentMode = parentMode === 'build' ? 'normal' : parentMode;

function inject() {
  try {
    writeHookOutput('SubagentStart', subagentMode, getStewardInstructions(subagentMode));
  } catch (_) {}
}

let matcher = null;
try {
  if (process.env.STEWARD_SUBAGENT_MATCHER) {
    matcher = new RegExp(process.env.STEWARD_SUBAGENT_MATCHER, 'i');
  }
} catch (_) {}

if (!matcher) {
  inject();
  process.exit(0);
}

let input = '';
let done = false;

function finish() {
  if (done) return;
  done = true;

  let agentType = '';
  try {
    const data = JSON.parse(input.replace(/^\uFEFF/, ''));
    agentType = String(data.agent_type || '').trim();
  } catch (_) {}

  if (agentType && !matcher.test(agentType)) process.exit(0);
  inject();
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', finish);
process.stdin.on('error', () => { finish(); process.exit(0); });
setTimeout(() => { finish(); process.exit(0); }, 1000).unref();
