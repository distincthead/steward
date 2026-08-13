#!/usr/bin/env node
// Activate Steward for Claude or Codex at session start.

const fs = require('fs');
const path = require('path');
const { getDefaultMode, getClaudeDir, isShellSafe } = require('./steward-config');
const { getStewardInstructions } = require('./steward-instructions');
const { isCodex, readMode, setMode, writeHookOutput } = require('./steward-runtime');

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

  if (mode === 'off') {
    if (isCodex) writeHookOutput('SessionStart', 'off');
    return;
  }

  let output = getStewardInstructions(mode);

  // Claude can display the current mode through a statusline. Codex has its
  // own hook badge, so only native Claude receives this one-time setup hint.
  if (!isCodex) try {
    let hasStatusline = false;
    if (fs.existsSync(settingsPath)) {
      const raw = fs.readFileSync(settingsPath, 'utf8').replace(/^\uFEFF/, '');
      hasStatusline = Boolean(JSON.parse(raw).statusLine);
    }

    const nudgeFlagPath = path.join(claudeDir, '.steward-statusline-nudged');
    if (!hasStatusline && !fs.existsSync(nudgeFlagPath)) {
      try { fs.writeFileSync(nudgeFlagPath, ''); } catch (_) {}
      const scriptName = 'steward-statusline.js';
      const scriptPath = path.join(__dirname, scriptName);

      if (isShellSafe(scriptPath)) {
        const command = `node "${scriptPath}"`;
        const snippet = '"statusLine": { "type": "command", "command": ' +
          JSON.stringify(command) + ' }';
        output += '\n\nSTATUSLINE SETUP AVAILABLE: Steward includes a mode badge such as ' +
          '[STEWARD] or [STEWARD:BUILD]. To enable it, add this to ' +
          settingsPath + ': ' + snippet;
      } else {
        output += '\n\nSTATUSLINE SETUP AVAILABLE: Run ' + scriptName +
          ' from Steward\'s hooks directory as a Claude statusLine command. ' +
          'Configure the path manually because the install path requires shell-specific escaping.';
      }
    }
  } catch (_) {}

  try { writeHookOutput('SessionStart', mode, output); } catch (_) {}
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', activate);
process.stdin.on('error', () => { activate(); process.exit(0); });
setTimeout(() => { activate(); process.exit(0); }, 1000).unref();
