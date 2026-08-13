#!/usr/bin/env node
// Remove only state and Claude settings owned by Steward. Host package files
// remain the responsibility of each host's normal uninstall command.

const fs = require('fs');
const path = require('path');
const { getConfigPath, getClaudeDir } = require('../hooks/steward-config');

const STATUSLINE_SCRIPT = 'steward-statusline';

function removeIfExists(filePath, label) {
  try {
    fs.unlinkSync(filePath);
    console.log(`Removed ${label}: ${filePath}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function removeDirectoryIfExists(directoryPath, label) {
  try {
    fs.rmSync(directoryPath, { recursive: true, force: false });
    console.log(`Removed ${label}: ${directoryPath}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

const claudeDir = getClaudeDir();
removeIfExists(path.join(claudeDir, '.steward-active'), 'mode state');
removeDirectoryIfExists(path.join(claudeDir, '.steward-sessions'), 'session mode state');
removeIfExists(path.join(claudeDir, '.steward-statusline-nudged'), 'statusline hint state');
removeIfExists(getConfigPath(), 'config file');

const settingsPath = path.join(claudeDir, 'settings.json');
try {
  const raw = fs.readFileSync(settingsPath, 'utf8').replace(/^\uFEFF/, '');
  const settings = JSON.parse(raw);
  const command = settings.statusLine && settings.statusLine.command;

  if (typeof command === 'string' && command.includes(STATUSLINE_SCRIPT)) {
    const remaining = command
      .split(/&&|;/)
      .map(segment => segment.trim())
      .filter(Boolean)
      .filter(segment => !segment.includes(STATUSLINE_SCRIPT));

    if (remaining.length === 0) delete settings.statusLine;
    else settings.statusLine.command = remaining.join(' && ');

    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf8');
    console.log(`Removed Steward statusLine configuration from ${settingsPath}`);
  }
} catch (error) {
  if (error.code === 'ENOENT') {
    // Nothing to clean.
  } else if (error instanceof SyntaxError) {
    console.warn(`settings.json is malformed; remove the Steward statusLine manually from ${settingsPath}`);
  } else {
    throw error;
  }
}
