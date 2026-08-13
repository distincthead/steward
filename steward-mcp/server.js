// Define Steward's MCP prompt and tool independently of the transport so the
// same protocol surface can be verified in memory and served over stdio.

import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { MODES, buildInstructions, resolveMode } from "./instructions.js";

const require = createRequire(import.meta.url);
const { version } = require("./package.json");

export function createStewardServer() {
  const server = new McpServer({ name: "steward", version });
  const modeArgument = z
    .enum(MODES)
    .optional()
    .describe("Steward mode: normal or build. Omit it to use the configured default.");

  server.registerPrompt(
    "steward",
    {
      title: "Steward",
      description: "Phase-aware engineering policy for coherent, limited implementation.",
      argsSchema: { mode: modeArgument },
    },
    ({ mode }) => ({
      messages: [{ role: "user", content: { type: "text", text: buildInstructions(mode) } }],
    }),
  );

  server.registerTool(
    "steward_instructions",
    {
      title: "Steward instructions",
      description: "Return the Steward kernel in normal or bounded build mode.",
      inputSchema: { mode: modeArgument },
      outputSchema: { mode: z.string(), instructions: z.string() },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ mode }) => {
      const resolvedMode = resolveMode(mode);
      const instructions = buildInstructions(resolvedMode);
      const structuredContent = { mode: resolvedMode, instructions };
      return { content: [{ type: "text", text: instructions }], structuredContent };
    },
  );

  return server;
}
