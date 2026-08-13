#!/usr/bin/env node
// Shared configuration for Claude, Codex, Pi, and MCP adapters.

const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_MODE = 'normal';
const RUNTIME_MODES = ['off', 'normal', 'build'];

function normalizeMode(mode) {
  if (typeof mode !== 'string') return null;
  const normalized = mode.trim().toLowerCase();
  return RUNTIME_MODES.includes(normalized) ? normalized : null;
}

function isDeactivationCommand(text) {
  const normalized = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[.!?\s]+$/, '');
  return normalized === 'stop steward';
}

function isShellSafe(value) {
  return typeof value === 'string' && /^[A-Za-z0-9 _.\-:/\\~]+$/.test(value);
}

function getConfigDir() {
  if (process.env.XDG_CONFIG_HOME) {
    return path.join(process.env.XDG_CONFIG_HOME, 'steward');
  }
  if (process.platform === 'win32') {
    return path.join(
      process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
      'steward',
    );
  }
  return path.join(os.homedir(), '.config', 'steward');
}

function getConfigPath() {
  return path.join(getConfigDir(), 'config.json');
}

function getClaudeDir() {
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
}

function readConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function getDefaultMode() {
  return normalizeMode(process.env.STEWARD_DEFAULT_MODE) ||
    normalizeMode(readConfig().defaultMode) ||
    DEFAULT_MODE;
}

function envFlag(name, fallback) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  const normalized = value.trim().toLowerCase();
  return normalized !== '' && normalized !== '0' && normalized !== 'false' && normalized !== 'no';
}

function getQuietStartup() {
  return envFlag('STEWARD_QUIET_STARTUP', readConfig().quietStartup === true);
}

function getHideStatus() {
  return envFlag('STEWARD_HIDE_STATUS', readConfig().hideStatus === true);
}

function writeDefaultMode(mode) {
  const normalized = normalizeMode(mode);
  if (!normalized) return null;

  const configPath = getConfigPath();
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  const config = readConfig();
  config.defaultMode = normalized;
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
  return normalized;
}

module.exports = {
  DEFAULT_MODE,
  RUNTIME_MODES,
  getClaudeDir,
  getConfigDir,
  getConfigPath,
  getDefaultMode,
  getHideStatus,
  getQuietStartup,
  isDeactivationCommand,
  isShellSafe,
  normalizeMode,
  writeDefaultMode,
};
