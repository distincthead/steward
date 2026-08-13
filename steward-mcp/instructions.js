// Pure instruction selection for the Steward MCP server.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { getStewardInstructions } = require("../hooks/steward-instructions.js");
const { getDefaultMode, normalizeMode } = require("../hooks/steward-config.js");

export const MODES = ["normal", "build"];

export function resolveMode(requested) {
  const requestedMode = normalizeMode(requested);
  if (MODES.includes(requestedMode)) return requestedMode;

  const defaultMode = normalizeMode(getDefaultMode());
  return MODES.includes(defaultMode) ? defaultMode : "normal";
}

export function buildInstructions(requested) {
  return getStewardInstructions(resolveMode(requested));
}
