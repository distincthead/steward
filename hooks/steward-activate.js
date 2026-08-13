#!/usr/bin/env node
// Activate Steward for Claude or Codex at session start.

const fs = require('fs');
const path = require('path');
const { getDefaultMode, getClaudeDir, isShellSafe } = require('./steward-config');
const { getStewardInstructions } = require('./steward-instructions');
const { isCodex, setMode, writeHookOutput } = require('./steward-runtime');

const claudeDir = getClaudeDir();
const settingsPath = path.join(claudeDir, 'settings.json');
const mode = getDefaultMode();

if (mode === 'off') {
  try { setMode('off'); } catch (_) {}
  if (isCodex) writeHookOutput('SessionStart', 'off');
  process.exit(0);
}

try { setMode(mode); } catch (_) {}

let output = getStewardInstructions(mode);

// Claude can display the current mode through a statusline. Codex has its own
// hook badge, so only native Claude receives this one-time setup hint.
if (!isCodex) try {
  let hasStatusline = false;
  if (fs.existsSync(settingsPath)) {
    const raw = fs.readFileSync(settingsPath, 'utf8').replace(/^\uFEFF/, '');
    hasStatusline = Boolean(JSON.parse(raw).statusLine);
  }

  const nudgeFlagPath = path.join(claudeDir, '.steward-statusline-nudged');
  if (!hasStatusline && !fs.existsSync(nudgeFlagPath)) {
    try { fs.writeFileSync(nudgeFlagPath, ''); } catch (_) {}
    const isWindows = process.platform === 'win32';
    const scriptName = isWindows ? 'steward-statusline.ps1' : 'steward-statusline.sh';
    const scriptPath = path.join(__dirname, scriptName);

    if (isShellSafe(scriptPath)) {
      const command = isWindows
        ? `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`
        : `bash "${scriptPath}"`;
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
