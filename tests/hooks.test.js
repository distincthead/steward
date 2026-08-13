#!/usr/bin/env node

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const root = path.join(__dirname, '..');
const config = require('../hooks/steward-config');

function run(script, env, input = '') {
  const childEnv = { ...process.env, ...env };
  delete childEnv.NODE_TEST_CONTEXT;
  delete childEnv.NODE_TEST_WORKER_ID;
  const captureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'steward-hook-output-'));
  const stdinPath = path.join(captureDir, 'stdin');
  const stdoutPath = path.join(captureDir, 'stdout');
  const stderrPath = path.join(captureDir, 'stderr');
  fs.writeFileSync(stdinPath, input);
  const stdinFd = fs.openSync(stdinPath, 'r');
  const stdoutFd = fs.openSync(stdoutPath, 'w');
  const stderrFd = fs.openSync(stderrPath, 'w');
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, 'hooks', script)], {
      env: childEnv,
      stdio: [stdinFd, stdoutFd, stderrFd],
    });
    fs.closeSync(stdinFd);
    fs.closeSync(stdoutFd);
    fs.closeSync(stderrFd);
    let spawnError = null;
    child.on('error', error => { spawnError = error; });
    child.on('close', status => {
      const stdout = fs.readFileSync(stdoutPath, 'utf8');
      const stderr = fs.readFileSync(stderrPath, 'utf8');
      fs.rmSync(captureDir, { recursive: true, force: true });
      if (spawnError) reject(spawnError);
      else resolve({ status, stdout, stderr });
    });
  });
}

async function withTemp(prefix, callback) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    await callback(temp);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

for (const name of [
  'CLAUDE_CONFIG_DIR',
  'PLUGIN_DATA',
  'STEWARD_DEFAULT_MODE',
  'STEWARD_SUBAGENT_MATCHER',
]) delete process.env[name];

async function main() {
assert.equal(config.DEFAULT_MODE, 'normal');
assert.equal(config.normalizeMode('normal'), 'normal');
assert.equal(config.normalizeMode('build'), 'build');
assert.equal(config.normalizeMode('ultra'), null);
assert.equal(config.isShellSafe('/home/u/steward/hooks/steward-statusline.sh'), true);
assert.equal(config.isShellSafe('/tmp/$(calc)/x.sh'), false);

await withTemp('steward-codex-', async temp => {
  const pluginData = path.join(temp, 'plugin-data');
  const env = {
    HOME: temp,
    USERPROFILE: temp,
    PLUGIN_DATA: pluginData,
    STEWARD_DEFAULT_MODE: 'build',
  };
  const state = path.join(pluginData, '.steward-active');

  let result = await run('steward-activate.js', env);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(state, 'utf8'), 'build');
  assert.equal(fs.existsSync(path.join(pluginData, '.ponytail-active')), false);
  let output = JSON.parse(result.stdout);
  assert.equal(output.systemMessage, 'STEWARD:BUILD');
  assert.match(output.hookSpecificOutput.additionalContext, /STEWARD MODE ACTIVE — build/);

  result = await run('steward-mode-tracker.js', env, JSON.stringify({ prompt: '@steward normal' }));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(state, 'utf8'), 'normal');
  output = JSON.parse(result.stdout);
  assert.equal(output.systemMessage, 'STEWARD:NORMAL');

  result = await run('steward-mode-tracker.js', env, JSON.stringify({ prompt: '@steward' }));
  output = JSON.parse(result.stdout);
  assert.match(output.hookSpecificOutput.additionalContext, /STEWARD MODE ACTIVE — normal/);

  result = await run(
    'steward-mode-tracker.js',
    { ...env, XDG_CONFIG_HOME: path.join(temp, 'config') },
    JSON.stringify({ prompt: '@steward default build' }),
  );
  output = JSON.parse(result.stdout);
  assert.equal(output.systemMessage, 'STEWARD:NORMAL');
  assert.equal(fs.readFileSync(state, 'utf8'), 'normal');

  result = await run('steward-mode-tracker.js', env, JSON.stringify({ prompt: '/ponytail ultra' }));
  assert.equal(result.stdout, '');
  assert.equal(fs.readFileSync(state, 'utf8'), 'normal');

  result = await run('steward-mode-tracker.js', env, JSON.stringify({ prompt: 'stop steward' }));
  output = JSON.parse(result.stdout);
  assert.equal(output.systemMessage, 'STEWARD:OFF');
  assert.equal(fs.readFileSync(state, 'utf8'), 'off');

  result = await run('steward-mode-tracker.js', env, JSON.stringify({ prompt: '@steward status' }));
  output = JSON.parse(result.stdout);
  assert.equal(output.systemMessage, 'STEWARD:OFF');
  assert.match(output.hookSpecificOutput.additionalContext, /STEWARD MODE ACTIVE — off/);
});

await withTemp('steward-claude-', async temp => {
  const claudeDir = path.join(temp, 'custom-claude');
  const env = {
    HOME: temp,
    USERPROFILE: temp,
    CLAUDE_CONFIG_DIR: claudeDir,
    STEWARD_DEFAULT_MODE: 'normal',
  };

  let result = await run('steward-activate.js', env);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(claudeDir, '.steward-active'), 'utf8'), 'normal');
  assert.match(result.stdout, /STEWARD MODE ACTIVE — normal/);
  assert.match(result.stdout, /STATUSLINE SETUP AVAILABLE/);
  assert.ok(fs.existsSync(path.join(claudeDir, '.steward-statusline-nudged')));

  result = await run('steward-activate.js', env);
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /STATUSLINE SETUP AVAILABLE/);
});

await withTemp('steward-off-', async temp => {
  const claudeDir = path.join(temp, '.claude');
  const result = await run('steward-activate.js', {
    HOME: temp,
    USERPROFILE: temp,
    CLAUDE_CONFIG_DIR: claudeDir,
    STEWARD_DEFAULT_MODE: 'off',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(fs.readFileSync(path.join(claudeDir, '.steward-active'), 'utf8'), 'off');
});

await withTemp('steward-subagent-', async temp => {
  const claudeDir = path.join(temp, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  fs.writeFileSync(path.join(claudeDir, '.steward-active'), 'build');

  const result = await run('steward-subagent.js', { HOME: temp, USERPROFILE: temp });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.match(output.hookSpecificOutput.additionalContext, /STEWARD MODE ACTIVE — normal/);
  assert.doesNotMatch(output.hookSpecificOutput.additionalContext, /## Build mode/);
});

await withTemp('steward-scope-', async temp => {
  const claudeDir = path.join(temp, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  fs.writeFileSync(path.join(claudeDir, '.steward-active'), 'normal');
  const base = { HOME: temp, USERPROFILE: temp };

  let result = await run(
    'steward-subagent.js',
    { ...base, STEWARD_SUBAGENT_MATCHER: 'general|plan' },
    JSON.stringify({ agent_type: 'Explore' }),
  );
  assert.equal(result.stdout, '');

  result = await run(
    'steward-subagent.js',
    { ...base, STEWARD_SUBAGENT_MATCHER: 'general|plan' },
    JSON.stringify({ agent_type: 'General-purpose' }),
  );
  assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /STEWARD MODE ACTIVE/);

  result = await run(
    'steward-subagent.js',
    { ...base, STEWARD_SUBAGENT_MATCHER: '(' },
    JSON.stringify({ agent_type: 'anything' }),
  );
  assert.match(JSON.parse(result.stdout).hookSpecificOutput.additionalContext, /STEWARD MODE ACTIVE/);
});

await withTemp('steward-default-', async temp => {
  const env = {
    HOME: temp,
    USERPROFILE: temp,
    XDG_CONFIG_HOME: path.join(temp, 'config'),
  };
  const result = await run(
    'steward-mode-tracker.js',
    env,
    JSON.stringify({ prompt: '/steward default build' }),
  );
  assert.equal(result.status, 0, result.stderr);
  const saved = JSON.parse(fs.readFileSync(path.join(temp, 'config', 'steward', 'config.json')));
  assert.equal(saved.defaultMode, 'build');
  assert.equal(fs.existsSync(path.join(temp, '.claude', '.steward-active')), false);
});

await withTemp('steward-merge-', async temp => {
  const previous = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = temp;
  try {
    const dir = path.join(temp, 'steward');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ hideStatus: true }));
    config.writeDefaultMode('build');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'config.json'))), {
      hideStatus: true,
      defaultMode: 'build',
    });
  } finally {
    if (previous === undefined) delete process.env.XDG_CONFIG_HOME;
    else process.env.XDG_CONFIG_HOME = previous;
  }
});

console.log('Steward hook compatibility checks passed');
}

main().catch(error => {
  process.nextTick(() => { throw error; });
});
