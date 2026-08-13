#!/usr/bin/env node
// Explicit, reversible management for Claude's single shared statusLine slot.

const fs = require('fs');
const path = require('path');
const { getClaudeDir, isShellSafe } = require('./steward-config');

const OWNED_DIR = 'steward';
const SCRIPT_NAME = 'statusline.js';
const CONFIG_NAME = 'statusline.json';
const SOURCE_SCRIPT = path.join(__dirname, 'steward-statusline.js');

function getPaths(claudeDir = getClaudeDir()) {
  const ownedDir = path.join(claudeDir, OWNED_DIR);
  return {
    claudeDir,
    configPath: path.join(ownedDir, CONFIG_NAME),
    ownedDir,
    scriptPath: path.join(ownedDir, SCRIPT_NAME),
    settingsPath: path.join(claudeDir, 'settings.json'),
  };
}

function managedCommand(claudeDir = getClaudeDir(), platform = process.platform) {
  const { scriptPath } = getPaths(claudeDir);
  if (!isShellSafe(scriptPath)) {
    throw new Error(`Claude config path requires unsupported shell escaping: ${scriptPath}`);
  }
  const commandPath = platform === 'win32' ? scriptPath.replace(/\\/g, '/') : scriptPath;
  return `node "${commandPath}"`;
}

function readJson(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

function writeFileAtomic(filePath, content, mode) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(temporary, content, { encoding: 'utf8', mode });
  try {
    fs.renameSync(temporary, filePath);
  } catch (error) {
    // Windows cannot always replace an existing file with renameSync.
    if (error.code === 'EEXIST' || error.code === 'EPERM') {
      fs.writeFileSync(filePath, content, { encoding: 'utf8', mode });
    } else {
      throw error;
    }
  } finally {
    try { fs.unlinkSync(temporary); } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  if (mode !== undefined) fs.chmodSync(filePath, mode);
}

function writeJsonAtomic(filePath, value, mode) {
  writeFileAtomic(filePath, `${JSON.stringify(value, null, 2)}\n`, mode);
}

function isManagedStatusLine(statusLine, claudeDir = getClaudeDir()) {
  return Boolean(
    statusLine &&
    statusLine.type === 'command' &&
    statusLine.command === managedCommand(claudeDir),
  );
}

function referencesManagedScript(statusLine, claudeDir = getClaudeDir()) {
  if (!statusLine || typeof statusLine.command !== 'string') return false;
  const scriptPath = getPaths(claudeDir).scriptPath;
  return statusLine.command.includes(scriptPath) ||
    statusLine.command.includes(scriptPath.replace(/\\/g, '/'));
}

function isLegacyStewardOnly(statusLine) {
  if (!statusLine || statusLine.type !== 'command' || typeof statusLine.command !== 'string') {
    return false;
  }
  return /steward-statusline\.(?:js|sh|ps1)/i.test(statusLine.command) &&
    !/[;&|]/.test(statusLine.command);
}

function referencesLegacySteward(statusLine) {
  return Boolean(
    statusLine &&
    typeof statusLine.command === 'string' &&
    /steward-statusline\.(?:js|sh|ps1)/i.test(statusLine.command),
  );
}

function syncStatuslineScript(claudeDir = getClaudeDir()) {
  const { scriptPath } = getPaths(claudeDir);
  const source = fs.readFileSync(SOURCE_SCRIPT, 'utf8');
  try {
    if (fs.readFileSync(scriptPath, 'utf8') === source) return false;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  writeFileAtomic(scriptPath, source, 0o755);
  return true;
}

function installStatusline(claudeDir = getClaudeDir()) {
  const paths = getPaths(claudeDir);
  const settings = readJson(paths.settingsPath, {});
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error(`${paths.settingsPath} must contain a JSON object.`);
  }
  const command = managedCommand(claudeDir);

  if (isManagedStatusLine(settings.statusLine, claudeDir)) {
    const config = readJson(paths.configPath, { previousStatusLine: null });
    syncStatuslineScript(claudeDir);
    return { changed: false, composed: Boolean(config.previousStatusLine), paths };
  }
  if (referencesManagedScript(settings.statusLine, claudeDir)) {
    throw new Error('The existing statusLine already references Steward in a custom command; leaving it unchanged.');
  }

  const existing = settings.statusLine;
  if (existing && (existing.type !== 'command' || typeof existing.command !== 'string')) {
    throw new Error('The existing statusLine is not a command; leaving it unchanged.');
  }
  if (referencesLegacySteward(existing) && !isLegacyStewardOnly(existing)) {
    throw new Error('The existing statusLine already contains a custom Steward segment; leaving it unchanged.');
  }
  const previousStatusLine = isLegacyStewardOnly(existing) ? null : existing || null;
  const config = { version: 1, previousStatusLine };
  writeJsonAtomic(paths.configPath, config, 0o600);
  syncStatuslineScript(claudeDir);

  const replacement = { type: 'command', command };
  if (existing && Number.isFinite(existing.refreshInterval)) {
    replacement.refreshInterval = existing.refreshInterval;
  }
  settings.statusLine = replacement;

  let settingsMode;
  try { settingsMode = fs.statSync(paths.settingsPath).mode & 0o777; } catch (_) {}
  writeJsonAtomic(paths.settingsPath, settings, settingsMode);
  return { changed: true, composed: Boolean(previousStatusLine), paths };
}

function removeStatusline(claudeDir = getClaudeDir()) {
  const paths = getPaths(claudeDir);
  const settings = readJson(paths.settingsPath, {});
  const config = readJson(paths.configPath, { previousStatusLine: null });

  if (referencesManagedScript(settings.statusLine, claudeDir) &&
      !isManagedStatusLine(settings.statusLine, claudeDir)) {
    return { changed: false, removed: false, reason: 'custom-reference', paths };
  }

  let changed = false;
  if (isManagedStatusLine(settings.statusLine, claudeDir)) {
    if (config && config.previousStatusLine) settings.statusLine = config.previousStatusLine;
    else delete settings.statusLine;
    let settingsMode;
    try { settingsMode = fs.statSync(paths.settingsPath).mode & 0o777; } catch (_) {}
    writeJsonAtomic(paths.settingsPath, settings, settingsMode);
    changed = true;
  }

  fs.rmSync(paths.ownedDir, { recursive: true, force: true });
  return { changed, removed: true, paths };
}

function statuslineStatus(claudeDir = getClaudeDir()) {
  const paths = getPaths(claudeDir);
  const settings = readJson(paths.settingsPath, {});
  const managed = isManagedStatusLine(settings.statusLine, claudeDir);
  const config = readJson(paths.configPath, null);
  return {
    composed: Boolean(managed && config && config.previousStatusLine),
    installed: managed,
    paths,
  };
}

function syncManagedStatusline(statusLine, claudeDir = getClaudeDir()) {
  if (!isManagedStatusLine(statusLine, claudeDir)) return false;
  syncStatuslineScript(claudeDir);
  return true;
}

function runCli() {
  const operation = (process.argv[2] || 'status').toLowerCase();
  if (operation === 'install') {
    const result = installStatusline();
    console.log(result.changed
      ? `Installed Steward status line${result.composed ? ' and preserved the existing command' : ''}.`
      : 'Steward status line is already installed; refreshed its renderer.');
    console.log('Restart Claude Code to pick up the statusLine setting.');
    return;
  }
  if (operation === 'remove' || operation === 'uninstall') {
    const result = removeStatusline();
    if (result.reason === 'custom-reference') {
      throw new Error('The current statusLine customizes Steward; remove that reference manually before cleanup.');
    }
    console.log(result.changed
      ? 'Removed Steward status line and restored the previous command.'
      : 'Removed Steward status-line files; the active command was already different.');
    return;
  }
  if (operation === 'status') {
    const result = statuslineStatus();
    console.log(result.installed
      ? `Steward status line is installed${result.composed ? ' and composed with a previous command' : ''}.`
      : 'Steward status line is not installed.');
    return;
  }
  throw new Error('Usage: steward-statusline-manager.js install|remove|status');
}

if (require.main === module) {
  try {
    runCli();
  } catch (error) {
    console.error(`Steward status-line error: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = {
  getPaths,
  installStatusline,
  isManagedStatusLine,
  managedCommand,
  removeStatusline,
  statuslineStatus,
  syncManagedStatusline,
  syncStatuslineScript,
};
