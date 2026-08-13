#!/usr/bin/env node
// Render Steward and, when explicitly configured, preserve the user's previous
// Claude status-line command by replaying the same JSON input to it.

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const MODES = new Set(['off', 'normal', 'build']);

function getClaudeDir() {
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
}

function readMode(sessionId, claudeDir = getClaudeDir()) {
  const normalized = typeof sessionId === 'string' ? sessionId.trim() : '';
  const statePath = normalized
    ? path.join(
      claudeDir,
      '.steward-sessions',
      `${crypto.createHash('sha256').update(normalized).digest('hex')}.mode`,
    )
    : path.join(claudeDir, '.steward-active');
  try {
    const mode = fs.readFileSync(statePath, 'utf8').trim();
    return MODES.has(mode) ? mode : null;
  } catch (_) {
    return null;
  }
}

function readPreviousStatusLine(claudeDir = getClaudeDir()) {
  try {
    const configPath = path.join(claudeDir, 'steward', 'statusline.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));
    const previous = config && config.previousStatusLine;
    return previous && previous.type === 'command' && typeof previous.command === 'string'
      ? previous
      : null;
  } catch (_) {
    return null;
  }
}

function shellInvocation(command, platform = process.platform, env = process.env) {
  if (platform === 'win32') {
    const configuredBash = env.CLAUDE_CODE_GIT_BASH_PATH;
    const shellValue = env.SHELL || '';
    const inheritedShell = /(?:^|[\\/])(?:ba|z|d?a)?sh(?:\.exe)?$/i.test(shellValue)
      ? (shellValue.startsWith('/') ? 'bash.exe' : shellValue)
      : '';
    const bash = configuredBash || inheritedShell;
    if (bash) return { executable: bash, args: ['-c', command] };
    const script = `$stewardInput = [Console]::In.ReadToEnd(); ` +
      `$stewardInput | & { ${command} }`;
    return {
      executable: 'powershell.exe',
      args: [
        '-NoProfile',
        '-NonInteractive',
        '-EncodedCommand',
        Buffer.from(script, 'utf16le').toString('base64'),
      ],
    };
  }

  const configured = env.CLAUDE_CODE_SHELL || env.SHELL || '';
  const shell = /(?:^|\/)(?:ba|z|d?a)?sh$/.test(configured) ? configured : '/bin/sh';
  return { executable: shell, args: ['-c', command] };
}

function runPreviousStatusLine(
  input,
  claudeDir = getClaudeDir(),
  spawn = spawnSync,
  platform = process.platform,
  env = process.env,
) {
  if (env.STEWARD_STATUSLINE_COMPOSING === '1') return '';
  const previous = readPreviousStatusLine(claudeDir);
  if (!previous) return '';

  const invocation = shellInvocation(previous.command, platform, env);
  const childEnv = { ...env, STEWARD_STATUSLINE_COMPOSING: '1' };
  delete childEnv.NODE_TEST_CONTEXT;
  delete childEnv.NODE_TEST_WORKER_ID;
  const result = spawn(invocation.executable, invocation.args, {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: childEnv,
    input,
    maxBuffer: 1024 * 1024,
    windowsHide: true,
  });
  if (typeof result.stderr === 'string' && result.stderr) {
    process.stderr.write(result.stderr);
  } else if (result.error) {
    process.stderr.write(`Steward could not run the previous status line: ${result.error.message}\n`);
  }
  return typeof result.stdout === 'string' ? result.stdout : '';
}

function renderBadge(mode) {
  if (!mode || mode === 'off') return '';
  const color = mode === 'build' ? 173 : 108;
  return `\u001b[38;5;${color}m(STEWARD:${mode.toUpperCase()})\u001b[0m`;
}

function combine(previous, badge) {
  const existing = String(previous || '').replace(/[\r\n]+$/, '');
  if (!existing) return badge;
  if (!badge) return existing;
  return `${existing} ${badge}`;
}

function render(
  input,
  claudeDir = getClaudeDir(),
  spawn = spawnSync,
  platform = process.platform,
  env = process.env,
) {
  let data = {};
  try { data = JSON.parse(input.replace(/^\uFEFF/, '')); } catch (_) {}
  const sessionId = typeof data.session_id === 'string' ? data.session_id : '';
  return combine(
    runPreviousStatusLine(input, claudeDir, spawn, platform, env),
    renderBadge(readMode(sessionId, claudeDir)),
  );
}

function run() {
  let input = '';
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    process.stdout.write(render(input));
  }
  process.stdin.on('data', chunk => { input += chunk; });
  process.stdin.on('end', finish);
  process.stdin.on('error', () => { finish(); process.exit(0); });
  setTimeout(() => { finish(); process.exit(0); }, 1000).unref();
}

if (require.main === module) run();

module.exports = {
  combine,
  readMode,
  render,
  renderBadge,
  runPreviousStatusLine,
  shellInvocation,
};
