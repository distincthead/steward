#!/usr/bin/env node

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const manager = require('../hooks/steward-statusline-manager');
const renderer = require('../hooks/steward-statusline');

async function withTemp(prefix, callback) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return await callback(temp);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function sessionState(claudeDir, sessionId) {
  const key = crypto.createHash('sha256').update(sessionId).digest('hex');
  return path.join(claudeDir, '.steward-sessions', `${key}.mode`);
}

function writeMode(claudeDir, sessionId, mode) {
  const state = sessionState(claudeDir, sessionId);
  fs.mkdirSync(path.dirname(state), { recursive: true });
  fs.writeFileSync(state, mode);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function stripAnsi(value) {
  return value.replace(/\u001b\[[0-9;]*m/g, '');
}

function makePreviousScript(temp) {
  const scriptPath = path.join(temp, 'previous statusline.js');
  fs.writeFileSync(scriptPath, `
const fs = require('fs');
const data = JSON.parse(fs.readFileSync(0, 'utf8'));
process.stdout.write('(EXISTING:' + data.session_id + ')\\n');
`);
  return scriptPath;
}

function runStable(scriptPath, claudeDir, sessionId) {
  const env = { ...process.env, CLAUDE_CONFIG_DIR: claudeDir };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  const captureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'steward-statusline-output-'));
  const stdinPath = path.join(captureDir, 'stdin');
  const stdoutPath = path.join(captureDir, 'stdout');
  const stderrPath = path.join(captureDir, 'stderr');
  fs.writeFileSync(stdinPath, JSON.stringify({ session_id: sessionId }));
  const stdinFd = fs.openSync(stdinPath, 'r');
  const stdoutFd = fs.openSync(stdoutPath, 'w');
  const stderrFd = fs.openSync(stderrPath, 'w');
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      env,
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
      else resolve({ status, stderr, stdout });
    });
  });
}

test('explicit install composes with and exactly restores an existing status line', async () => {
  await withTemp('steward-statusline-compose-', async temp => {
    const claudeDir = path.join(temp, 'Claude Config With Spaces');
    const settingsPath = path.join(claudeDir, 'settings.json');
    const original = {
      enableWorkflows: true,
      statusLine: {
        type: 'command',
        command: 'existing-statusline --compact',
        refreshInterval: 7,
      },
    };
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify(original, null, 2));

    const installed = manager.installStatusline(claudeDir);
    assert.equal(installed.changed, true);
    assert.equal(installed.composed, true);
    const settings = readJson(settingsPath);
    assert.equal(settings.statusLine.command, manager.managedCommand(claudeDir));
    assert.equal(settings.statusLine.refreshInterval, 7);
    assert.deepEqual(readJson(installed.paths.configPath).previousStatusLine, original.statusLine);
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(installed.paths.configPath).mode & 0o777, 0o600);
      assert.equal(fs.statSync(installed.paths.scriptPath).mode & 0o777, 0o755);
    }
    assert.equal(
      fs.readFileSync(installed.paths.scriptPath, 'utf8'),
      fs.readFileSync(path.join(__dirname, '..', 'hooks', 'steward-statusline.js'), 'utf8'),
    );

    writeMode(claudeDir, 'alpha', 'build');
    assert.equal(renderer.readMode('alpha', claudeDir), 'build');
    const input = JSON.stringify({ session_id: 'alpha' });
    const calls = [];
    const fakeSpawn = (executable, args, options) => {
      calls.push({ args, executable, options });
      return { status: 0, stderr: '', stdout: '(EXISTING:alpha)\n' };
    };
    let output = renderer.render(input, claudeDir, fakeSpawn, 'linux', { SHELL: '/bin/sh' });
    assert.equal(
      stripAnsi(output),
      '(EXISTING:alpha) (STEWARD:BUILD)',
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0].executable, '/bin/sh');
    assert.deepEqual(calls[0].args, ['-c', original.statusLine.command]);
    assert.equal(calls[0].options.input, input);
    assert.equal(calls[0].options.env.STEWARD_STATUSLINE_COMPOSING, '1');

    writeMode(claudeDir, 'alpha', 'off');
    output = renderer.render(input, claudeDir, fakeSpawn, 'linux', { SHELL: '/bin/sh' });
    assert.equal(stripAnsi(output), '(EXISTING:alpha)');

    const repeated = manager.installStatusline(claudeDir);
    assert.equal(repeated.changed, false);
    assert.deepEqual(readJson(installed.paths.configPath).previousStatusLine, original.statusLine);

    fs.writeFileSync(installed.paths.scriptPath, 'stale');
    assert.equal(manager.syncManagedStatusline(settings.statusLine, claudeDir), true);
    assert.match(fs.readFileSync(installed.paths.scriptPath, 'utf8'), /STEWARD_STATUSLINE_COMPOSING/);

    const removed = manager.removeStatusline(claudeDir);
    assert.equal(removed.changed, true);
    assert.deepEqual(readJson(settingsPath), original);
    assert.equal(fs.existsSync(installed.paths.ownedDir), false);
  });
});

test('install without a previous status line is reversible and renders explicit normal mode', async () => {
  await withTemp('steward-statusline-only-', async temp => {
    const claudeDir = path.join(temp, '.claude');
    const settingsPath = path.join(claudeDir, 'settings.json');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify({ enabledPlugins: { 'steward@steward': true } }));

    const installed = manager.installStatusline(claudeDir);
    assert.equal(installed.composed, false);
    writeMode(claudeDir, 'normal-session', 'normal');
    const result = await runStable(installed.paths.scriptPath, claudeDir, 'normal-session');
    assert.equal(result.status, 0, JSON.stringify(result));
    assert.equal(stripAnsi(result.stdout), '(STEWARD:NORMAL)');

    manager.removeStatusline(claudeDir);
    assert.deepEqual(readJson(settingsPath), {
      enabledPlugins: { 'steward@steward': true },
    });
  });
});

test('a failing previous command cannot suppress the Steward segment', async () => {
  await withTemp('steward-statusline-failure-', temp => {
    const claudeDir = path.join(temp, '.claude');
    const settingsPath = path.join(claudeDir, 'settings.json');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify({
      statusLine: {
        type: 'command',
        command: 'failing-statusline',
      },
    }));
    const installed = manager.installStatusline(claudeDir);
    writeMode(claudeDir, 'failure-session', 'normal');
    const output = renderer.render(
      JSON.stringify({ session_id: 'failure-session' }),
      claudeDir,
      () => ({ status: 1, stderr: '', stdout: '' }),
      'linux',
      { SHELL: '/bin/sh' },
    );
    assert.equal(stripAnsi(output), '(STEWARD:NORMAL)');
    assert.ok(fs.existsSync(installed.paths.scriptPath));
  });
});

test('manager refuses malformed settings and custom managed-script references', async () => {
  await withTemp('steward-statusline-refuse-', temp => {
    const malformedDir = path.join(temp, 'malformed');
    const malformedPath = path.join(malformedDir, 'settings.json');
    fs.mkdirSync(malformedDir, { recursive: true });
    fs.writeFileSync(malformedPath, '{ broken');
    assert.throws(() => manager.installStatusline(malformedDir), SyntaxError);
    assert.equal(fs.readFileSync(malformedPath, 'utf8'), '{ broken');
    assert.equal(fs.existsSync(path.join(malformedDir, 'steward')), false);

    const customDir = path.join(temp, 'custom');
    const customPath = path.join(customDir, 'settings.json');
    fs.mkdirSync(customDir, { recursive: true });
    const custom = {
      statusLine: {
        type: 'command',
        command: `${manager.managedCommand(customDir)} && echo custom`,
      },
    };
    fs.writeFileSync(customPath, JSON.stringify(custom));
    assert.throws(() => manager.installStatusline(customDir), /custom command/);
    assert.deepEqual(readJson(customPath), custom);
    assert.equal(manager.removeStatusline(customDir).reason, 'custom-reference');

    const mixedDir = path.join(temp, 'mixed-legacy');
    const mixedPath = path.join(mixedDir, 'settings.json');
    fs.mkdirSync(mixedDir, { recursive: true });
    const mixed = {
      statusLine: {
        type: 'command',
        command: 'existing-statusline && node /old/hooks/steward-statusline.js',
      },
    };
    fs.writeFileSync(mixedPath, JSON.stringify(mixed));
    assert.throws(() => manager.installStatusline(mixedDir), /custom Steward segment/);
    assert.deepEqual(readJson(mixedPath), mixed);

    const unsafeDir = path.join(temp, 'unsafe$(path)');
    fs.mkdirSync(unsafeDir, { recursive: true });
    fs.writeFileSync(path.join(unsafeDir, 'settings.json'), '{}');
    assert.throws(() => manager.installStatusline(unsafeDir), /unsupported shell escaping/);
    assert.equal(fs.existsSync(path.join(unsafeDir, 'steward')), false);
  });
});

test('legacy Steward-only commands migrate without recursively preserving themselves', async () => {
  await withTemp('steward-statusline-legacy-', temp => {
    const claudeDir = path.join(temp, '.claude');
    const settingsPath = path.join(claudeDir, 'settings.json');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify({
      statusLine: {
        type: 'command',
        command: 'node "/old/cache/hooks/steward-statusline.js"',
      },
    }));
    const result = manager.installStatusline(claudeDir);
    assert.equal(result.composed, false);
    assert.equal(readJson(result.paths.configPath).previousStatusLine, null);
  });
});

test('renderer chooses the host shell deliberately and combines segments predictably', () => {
  assert.deepEqual(renderer.shellInvocation('echo ok', 'linux', {
    CLAUDE_CODE_SHELL: '/bin/zsh',
  }), {
    executable: '/bin/zsh',
    args: ['-c', 'echo ok'],
  });
  assert.deepEqual(renderer.shellInvocation('echo ok', 'linux', { SHELL: '/bin/fish' }), {
    executable: '/bin/sh',
    args: ['-c', 'echo ok'],
  });
  assert.deepEqual(renderer.shellInvocation('echo ok', 'win32', {
    CLAUDE_CODE_GIT_BASH_PATH: 'C:\\Git\\bin\\bash.exe',
  }), {
    executable: 'C:\\Git\\bin\\bash.exe',
    args: ['-c', 'echo ok'],
  });
  assert.equal(renderer.shellInvocation('echo ok', 'win32', {}).executable, 'powershell.exe');
  const powershell = renderer.shellInvocation('Write-Output ok', 'win32', {});
  const decoded = Buffer.from(powershell.args.at(-1), 'base64').toString('utf16le');
  assert.match(decoded, /Console\]::In\.ReadToEnd/);
  assert.match(decoded, /Write-Output ok/);
  assert.equal(renderer.shellInvocation('echo ok', 'win32', { SHELL: '/usr/bin/bash' }).executable, 'bash.exe');
  assert.equal(renderer.combine('one\n', 'two'), 'one two');
  assert.equal(stripAnsi(renderer.renderBadge('normal')), '(STEWARD:NORMAL)');
  assert.equal(renderer.renderBadge('off'), '');
});

test('real compositor replays stdin to an existing command', {
  skip: process.env.STEWARD_RUN_STATUSLINE_INTEGRATION !== '1',
}, async () => {
  await withTemp('steward-statusline-integration-', async temp => {
    const claudeDir = path.join(temp, 'Claude Config');
    const settingsPath = path.join(claudeDir, 'settings.json');
    const previousScript = makePreviousScript(temp);
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify({
      statusLine: {
        type: 'command',
        command: `"${process.execPath}" "${previousScript}"`,
      },
    }));

    const installed = manager.installStatusline(claudeDir);
    writeMode(claudeDir, 'integration-session', 'build');
    let result = await runStable(installed.paths.scriptPath, claudeDir, 'integration-session');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      stripAnsi(result.stdout),
      '(EXISTING:integration-session) (STEWARD:BUILD)',
      result.stderr,
    );

    writeMode(claudeDir, 'integration-session', 'off');
    result = await runStable(installed.paths.scriptPath, claudeDir, 'integration-session');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(stripAnsi(result.stdout), '(EXISTING:integration-session)');
  });
});
