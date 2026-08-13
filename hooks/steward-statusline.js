#!/usr/bin/env node
// Render the mode for the session described by Claude's status-line input.

const { readMode } = require('./steward-runtime');

let input = '';
let done = false;

function render() {
  if (done) return;
  done = true;

  let data = {};
  try { data = JSON.parse(input.replace(/^\uFEFF/, '')); } catch (_) {}

  const sessionId = typeof data.session_id === 'string' ? data.session_id : '';
  const mode = readMode(sessionId);
  if (!mode || mode === 'off') return;

  const color = mode === 'build' ? 173 : 108;
  const label = mode === 'normal' ? 'STEWARD' : `STEWARD:${mode.toUpperCase()}`;
  process.stdout.write(`\u001b[38;5;${color}m[${label}]\u001b[0m`);
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', render);
process.stdin.on('error', () => { render(); process.exit(0); });
setTimeout(() => { render(); process.exit(0); }, 1000).unref();
