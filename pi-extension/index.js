import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  DEFAULT_MODE,
  RUNTIME_MODES,
  getDefaultMode,
  getHideStatus,
  getQuietStartup,
  isDeactivationCommand,
  normalizeMode,
  writeDefaultMode,
} = require("../hooks/steward-config.js");
const { getStewardInstructions } = require("../hooks/steward-instructions.js");

export const readDefaultMode = getDefaultMode;
export const readQuietStartup = getQuietStartup;
export { writeDefaultMode };

const MODE_LIST = RUNTIME_MODES.join("|");

export function resolveSessionMode(entries, fallbackMode = DEFAULT_MODE) {
  const fallback = normalizeMode(fallbackMode) || DEFAULT_MODE;
  if (!Array.isArray(entries)) return fallback;

  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    if (entry?.type !== "custom" || entry?.customType !== "steward-mode") continue;
    const mode = normalizeMode(entry?.data?.mode);
    if (mode) return mode;
  }

  return fallback;
}

export function parseStewardCommand(text) {
  const normalized = String(text || "").trim().toLowerCase();
  if (!normalized || normalized === "status") return { type: "status" };

  const [primary, secondary] = normalized.split(/\s+/);
  if (primary === "default") {
    const mode = normalizeMode(secondary);
    return mode
      ? { type: "set-default", mode }
      : { type: "invalid", reason: "invalid-default-mode" };
  }

  const mode = normalizeMode(primary);
  return mode
    ? { type: "set-mode", mode }
    : { type: "invalid", reason: "invalid-mode" };
}

export default function stewardExtension(pi) {
  let currentMode = DEFAULT_MODE;
  let configuredDefaultMode = getDefaultMode();
  let hideStatus = getHideStatus();
  let isActive = false;
  let lastContext = null;

  function syncStatus(context) {
    if (context) lastContext = context;
    const currentContext = context || lastContext;
    if (hideStatus || !currentContext?.ui?.setStatus) return;

    let theme;
    try {
      theme = currentContext.ui.theme;
      if (!theme?.fg) return;
    } catch (_) {
      return;
    }

    if (currentMode === "off") {
      currentContext.ui.setStatus("steward", "");
      return;
    }

    const icons = { normal: "⚖", build: "◆" };
    const activity = isActive ? theme.fg("accent", "●") : theme.fg("dim", "○");
    const label = icons[currentMode] + " " + currentMode.toUpperCase();
    currentContext.ui.setStatus(
      "steward",
      activity + " " + theme.fg("muted", "steward: ") + theme.fg("text", label),
    );
  }

  function setMode(mode, context) {
    const normalized = normalizeMode(mode);
    if (!normalized) return;
    currentMode = normalized;
    pi.appendEntry("steward-mode", { mode: normalized });
    syncStatus(context);
    context?.ui?.notify?.(`Steward mode set to ${normalized}.`, "info");
  }

  function sendSkill(skillName, args, context) {
    const tail = String(args || "").trim();
    const message = tail ? `${skillName} ${tail}` : skillName;
    if (context?.isIdle?.() === false) {
      pi.sendUserMessage(message, { deliverAs: "followUp" });
      context?.ui?.notify?.(`${skillName} queued as follow-up.`, "info");
      return;
    }
    pi.sendUserMessage(message);
  }

  pi.registerCommand("steward", {
    description: `Report or set mode: ${MODE_LIST}. Also: default <mode>`,
    handler: async (args, context) => {
      const parsed = parseStewardCommand(args);

      if (parsed.type === "status") {
        context?.ui?.notify?.(
          `Steward: current ${currentMode} • default ${configuredDefaultMode}`,
          "info",
        );
        return;
      }

      if (parsed.type === "set-default") {
        try {
          const written = writeDefaultMode(parsed.mode);
          if (written) {
            configuredDefaultMode = getDefaultMode();
            const message = configuredDefaultMode === written
              ? `Default Steward mode set to ${written}.`
              : `Saved default ${written}, but an environment override keeps ${configuredDefaultMode}.`;
            context?.ui?.notify?.(message, "info");
          }
        } catch (error) {
          context?.ui?.notify?.(`Failed to save default mode: ${error.message}`, "error");
        }
        return;
      }

      if (parsed.type === "set-mode") {
        setMode(parsed.mode, context);
        return;
      }

      context?.ui?.notify?.("Usage: /steward normal|build|off|default <mode>", "warning");
    },
  });

  for (const skill of ["steward-prune", "steward-debt", "steward-help"]) {
    pi.registerCommand(skill, {
      description: `Run /skill:${skill}`,
      handler: (args, context) => sendSkill(`/skill:${skill}`, args, context),
    });
  }

  pi.on("input", async (event) => {
    if (event?.source === "extension") return;
    if (currentMode !== "off" && isDeactivationCommand(event?.text)) setMode("off");
  });

  pi.on("session_start", async (_event, context) => {
    const entries = context?.sessionManager?.getBranch?.() ||
      context?.sessionManager?.getEntries?.() || [];
    configuredDefaultMode = getDefaultMode();
    hideStatus = getHideStatus();
    currentMode = resolveSessionMode(entries, configuredDefaultMode);
    syncStatus(context);
    if (!getQuietStartup()) context?.ui?.notify?.(`Steward loaded: ${currentMode}`, "info");
  });

  pi.on("agent_start", async (_event, context) => {
    isActive = true;
    syncStatus(context);
  });

  pi.on("agent_end", async (_event, context) => {
    isActive = false;
    syncStatus(context);
  });

  pi.on("before_agent_start", async (event) => {
    if (!currentMode || currentMode === "off") return;
    const base = event?.systemPrompt ? `${event.systemPrompt}\n\n` : "";
    return { systemPrompt: base + getStewardInstructions(currentMode) };
  });
}
