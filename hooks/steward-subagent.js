#!/usr/bin/env node
// Inject Steward into subagents. Parent build mode intentionally becomes
// normal mode here: a delegated task must establish its own bounded scope
// before receiving aggressive build pressure.

const { getStewardInstructions } = require('./steward-instructions');
const { readMode, writeHookOutput } = require('./steward-runtime');

function inject(mode) {
  try {
    writeHookOutput('SubagentStart', mode, getStewardInstructions(mode));
  } catch (_) {}
}

let matcher = null;
try {
  if (process.env.STEWARD_SUBAGENT_MATCHER) {
    matcher = new RegExp(process.env.STEWARD_SUBAGENT_MATCHER, 'i');
  }
} catch (_) {}

let input = '';
let done = false;

function finish() {
  if (done) return;
  done = true;

  let data = {};
  try {
    data = JSON.parse(input.replace(/^\uFEFF/, ''));
  } catch (_) {}

  const agentType = String(data.agent_type || '').trim();
  if (matcher && agentType && !matcher.test(agentType)) process.exit(0);

  const sessionId = typeof data.session_id === 'string' ? data.session_id : '';
  const parentMode = readMode(sessionId);
  if (!parentMode || parentMode === 'off') return;

  const subagentMode = parentMode === 'build' ? 'normal' : parentMode;
  inject(subagentMode);
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', finish);
process.stdin.on('error', () => { finish(); process.exit(0); });
setTimeout(() => { finish(); process.exit(0); }, 1000).unref();
