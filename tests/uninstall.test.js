#!/usr/bin/env node

const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { installStatusline } = require('../hooks/steward-statusline-manager');

const root = path.join(__dirname, '..');

function runUninstall(env) {
  const childEnv = { ...process.env, ...env };
  delete childEnv.NODE_TEST_CONTEXT;
  delete childEnv.NODE_TEST_WORKER_ID;
  const captureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'steward-uninstall-output-'));
  const stdoutPath = path.join(captureDir, 'stdout');
  const stderrPath = path.join(captureDir, 'stderr');
  const stdoutFd = fs.openSync(stdoutPath, 'w');
  const stderrFd = fs.openSync(stderrPath, 'w');
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, 'scripts', 'uninstall.js')], {
      env: childEnv,
      stdio: ['ignore', stdoutFd, stderrFd],
    });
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

async function main() {
await withTemp('steward-uninstall-', async temp => {
  const home = path.join(temp, 'home');
  const claudeDir = path.join(home, '.claude');
  const configHome = path.join(temp, 'config');
  fs.mkdirSync(claudeDir, { recursive: true });
  fs.mkdirSync(path.join(configHome, 'steward'), { recursive: true });
  fs.mkdirSync(path.join(configHome, 'ponytail'), { recursive: true });

  const stewardState = path.join(claudeDir, '.steward-active');
  const stewardSessions = path.join(claudeDir, '.steward-sessions');
  const stewardNudge = path.join(claudeDir, '.steward-statusline-nudged');
  const stewardV2Nudge = path.join(claudeDir, '.steward-statusline-v2-nudged');
  const ponytailState = path.join(claudeDir, '.ponytail-active');
  const stewardConfig = path.join(configHome, 'steward', 'config.json');
  const ponytailConfig = path.join(configHome, 'ponytail', 'config.json');
  for (const file of [stewardState, stewardNudge, stewardV2Nudge, ponytailState]) {
    fs.writeFileSync(file, 'normal');
  }
  fs.mkdirSync(stewardSessions);
  fs.writeFileSync(path.join(stewardSessions, 'session.mode'), 'build');
  fs.writeFileSync(stewardConfig, JSON.stringify({ defaultMode: 'normal' }));
  fs.writeFileSync(ponytailConfig, JSON.stringify({ defaultMode: 'full' }));

  const settingsPath = path.join(claudeDir, 'settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({
    statusLine: {
      type: 'command',
      command: 'bash /plugins/ponytail-statusline.sh && bash /plugins/steward-statusline.sh',
    },
  }));

  const result = await runUninstall({
    HOME: home,
    USERPROFILE: home,
    XDG_CONFIG_HOME: configHome,
    CLAUDE_CONFIG_DIR: claudeDir,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(stewardState), false);
  assert.equal(fs.existsSync(stewardSessions), false);
  assert.equal(fs.existsSync(stewardNudge), false);
  assert.equal(fs.existsSync(stewardV2Nudge), false);
  assert.equal(fs.existsSync(stewardConfig), false);
  assert.equal(fs.existsSync(ponytailState), true);
  assert.equal(fs.existsSync(ponytailConfig), true);
  const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  assert.equal(settings.statusLine.command, 'bash /plugins/ponytail-statusline.sh');
});

await withTemp('steward-uninstall-managed-statusline-', async temp => {
  const claudeDir = path.join(temp, '.claude');
  const configHome = path.join(temp, 'config');
  const settingsPath = path.join(claudeDir, 'settings.json');
  const previousStatusLine = {
    type: 'command',
    command: 'bash /plugins/existing-statusline.sh',
    refreshInterval: 5,
  };
  fs.mkdirSync(claudeDir, { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify({ statusLine: previousStatusLine }));
  const installed = installStatusline(claudeDir);
  assert.equal(fs.existsSync(installed.paths.ownedDir), true);

  const result = await runUninstall({
    HOME: temp,
    USERPROFILE: temp,
    CLAUDE_CONFIG_DIR: claudeDir,
    XDG_CONFIG_HOME: configHome,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(settingsPath, 'utf8')).statusLine, previousStatusLine);
  assert.equal(fs.existsSync(installed.paths.ownedDir), false);
});

await withTemp('steward-uninstall-malformed-', async temp => {
  const claudeDir = path.join(temp, '.claude');
  fs.mkdirSync(claudeDir, { recursive: true });
  const settingsPath = path.join(claudeDir, 'settings.json');
  const malformed = '{ "statusLine": { "command": "steward-statusline.sh", broken';
  fs.writeFileSync(settingsPath, malformed);
  const result = await runUninstall({
    HOME: temp,
    USERPROFILE: temp,
    CLAUDE_CONFIG_DIR: claudeDir,
    XDG_CONFIG_HOME: path.join(temp, 'config'),
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout + result.stderr, /malformed/i);
  assert.equal(fs.readFileSync(settingsPath, 'utf8'), malformed);
});

console.log('Steward uninstall isolation checks passed');
}

main().catch(error => {
  process.nextTick(() => { throw error; });
});
