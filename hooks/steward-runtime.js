const fs = require('fs');
const path = require('path');
const { getClaudeDir } = require('./steward-config');

const STATE_FILE = '.steward-active';
const isCodex = Boolean(process.env.PLUGIN_DATA);
const stateDir = isCodex ? process.env.PLUGIN_DATA : getClaudeDir();
const statePath = path.join(stateDir, STATE_FILE);

function setMode(mode) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, mode);
}

function readMode() {
  try {
    return fs.readFileSync(statePath, 'utf8').trim() || null;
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
  isCodex,
  readMode,
  setMode,
  statePath,
  writeHookOutput,
};
