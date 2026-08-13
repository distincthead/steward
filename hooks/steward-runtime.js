const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getClaudeDir } = require('./steward-config');

const LEGACY_STATE_FILE = '.steward-active';
const SESSION_STATE_DIR = '.steward-sessions';
const isCodex = Boolean(process.env.PLUGIN_DATA);
const stateDir = isCodex ? process.env.PLUGIN_DATA : getClaudeDir();
const statePath = path.join(stateDir, LEGACY_STATE_FILE);

function getStatePath(sessionId) {
  const normalized = typeof sessionId === 'string' ? sessionId.trim() : '';
  if (!normalized) return statePath;

  const key = crypto.createHash('sha256').update(normalized).digest('hex');
  return path.join(stateDir, SESSION_STATE_DIR, `${key}.mode`);
}

function setMode(sessionId, mode) {
  const target = getStatePath(sessionId);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, mode);
}

function readMode(sessionId) {
  const target = getStatePath(sessionId);
  try {
    return fs.readFileSync(target, 'utf8').trim() || null;
  } catch (_) {
    return null;
  }
}

function writeHookOutput(event, mode, context = '') {
  if (isCodex) {
    const output = { systemMessage: `STEWARD:${mode.toUpperCase()}` };
    if (context) {
      output.hookSpecificOutput = {
        hookEventName: event,
        additionalContext: context,
      };
    }
    process.stdout.write(JSON.stringify(output));
    return;
  }

  if (event === 'SubagentStart') {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: event, additionalContext: context },
    }));
    return;
  }

  process.stdout.write(context);
}

module.exports = {
  getStatePath,
  isCodex,
  readMode,
  SESSION_STATE_DIR,
  setMode,
  statePath,
  writeHookOutput,
};
