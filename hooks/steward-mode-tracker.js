#!/usr/bin/env node
// Track explicit Steward mode commands without intercepting specialist skills.

const {
  getDefaultMode,
  isDeactivationCommand,
  normalizeMode,
  writeDefaultMode,
} = require('./steward-config');
const { readMode, setMode, writeHookOutput } = require('./steward-runtime');

let input = '';
let done = false;

function emit(mode, context) {
  writeHookOutput('UserPromptSubmit', mode, context);
}

function finish() {
  if (done) return;
  done = true;

  try {
    const data = JSON.parse(input.replace(/^\uFEFF/, ''));
    const prompt = String(data.prompt || '').trim().toLowerCase();

    if (isDeactivationCommand(prompt)) {
      setMode('off');
      emit('off', 'STEWARD MODE OFF');
      return;
    }

    const parts = prompt.split(/\s+/);
    const command = (parts[0] || '').replace(/^[@$]/, '/');
    if (command !== '/steward' && command !== '/steward:steward') return;

    const argument = parts[1] || '';
    if (argument === 'default') {
      const mode = normalizeMode(parts[2]);
      if (mode) {
        const activeMode = readMode() || getDefaultMode();
        writeDefaultMode(mode);
        emit(activeMode, 'STEWARD DEFAULT SET — new sessions start in ' + mode + '.');
      } else {
        emit(readMode() || getDefaultMode(), 'STEWARD USAGE — /steward default normal|build|off');
      }
      return;
    }

    if (!argument || argument === 'status') {
      const mode = readMode() || getDefaultMode();
      emit(mode, 'STEWARD MODE ACTIVE — ' + mode);
      return;
    }

    const mode = normalizeMode(argument);
    if (!mode) {
      emit(readMode() || getDefaultMode(), 'STEWARD USAGE — /steward normal|build|off');
      return;
    }

    if (mode === 'off') {
      setMode('off');
      emit('off', 'STEWARD MODE OFF');
      return;
    }

    setMode(mode);
    emit(mode, 'STEWARD MODE CHANGED — ' + mode);
  } catch (_) {
    // Hooks are best-effort and must never block a session on malformed input.
  }
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', finish);
process.stdin.on('error', () => { finish(); process.exit(0); });
setTimeout(() => { finish(); process.exit(0); }, 1000).unref();
