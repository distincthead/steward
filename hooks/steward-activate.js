#!/usr/bin/env node
// Activate Steward for Claude or Codex at session start.

const fs = require('fs');
const path = require('path');
const { getDefaultMode, getClaudeDir } = require('./steward-config');
const { getStewardInstructions } = require('./steward-instructions');
const { isCodex, readMode, setMode, writeHookOutput } = require('./steward-runtime');
const { syncManagedStatusline } = require('./steward-statusline-manager');

const claudeDir = getClaudeDir();
const settingsPath = path.join(claudeDir, 'settings.json');
let input = '';
let done = false;

function activate() {
  if (done) return;
  done = true;

  let data = {};
  try { data = JSON.parse(input.replace(/^\uFEFF/, '')); } catch (_) {}

  const sessionId = typeof data.session_id === 'string' ? data.session_id : '';
  const source = typeof data.source === 'string' ? data.source.toLowerCase() : 'startup';
  const beginsFresh = source === 'startup' || source === 'clear' || source === 'fork';
  const mode = beginsFresh
    ? getDefaultMode()
    : readMode(sessionId) || getDefaultMode();

  try { setMode(sessionId, mode); } catch (_) {}

  let hasStatusline = false;
  let stewardStatuslineInstalled = false;
  if (!isCodex) try {
    let settings = {};
    if (fs.existsSync(settingsPath)) {
      const raw = fs.readFileSync(settingsPath, 'utf8').replace(/^\uFEFF/, '');
      settings = JSON.parse(raw);
    }
    hasStatusline = Boolean(settings.statusLine);
    stewardStatuslineInstalled = syncManagedStatusline(settings.statusLine, claudeDir);
  } catch (_) {}

  if (mode === 'off') {
    if (isCodex) writeHookOutput('SessionStart', 'off');
    return;
  }

  let output = getStewardInstructions(mode);

  // Claude can display the current mode through a statusline. Codex has its
  // own hook badge, so only native Claude receives this one-time setup hint.
  if (!isCodex) try {
    const nudgeFlagPath = path.join(claudeDir, '.steward-statusline-v2-nudged');
    if (!stewardStatuslineInstalled && !fs.existsSync(nudgeFlagPath)) {
      try { fs.writeFileSync(nudgeFlagPath, ''); } catch (_) {}
      output += '\n\nSTATUSLINE AVAILABLE: Run /steward-statusline install to show ' +
        '(STEWARD:NORMAL) or (STEWARD:BUILD). ' + (hasStatusline
          ? 'Steward will preserve and compose with your existing status-line command.'
          : 'Installation is explicit and reversible.');
    }
  } catch (_) {}

  try { writeHookOutput('SessionStart', mode, output); } catch (_) {}
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', activate);
process.stdin.on('error', () => { activate(); process.exit(0); });
setTimeout(() => { activate(); process.exit(0); }, 1000).unref();
