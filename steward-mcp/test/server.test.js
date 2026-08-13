import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { createStewardServer } from "../server.js";

test("MCP exposes the Steward prompt and read-only instruction tool", async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createStewardServer();
  const client = new Client({ name: "steward-test", version: "0.0.0" });

  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    const prompts = await client.listPrompts();
    const tools = await client.listTools();
    assert.deepEqual(prompts.prompts.map(item => item.name), ["steward"]);
    assert.deepEqual(tools.tools.map(item => item.name), ["steward_instructions"]);
    assert.equal(tools.tools[0].annotations.readOnlyHint, true);

    const prompt = await client.getPrompt({
      name: "steward",
      arguments: { mode: "build" },
    });
    assert.match(prompt.messages[0].content.text, /STEWARD MODE ACTIVE — build/);

    const result = await client.callTool({
      name: "steward_instructions",
      arguments: { mode: "normal" },
    });
    assert.equal(result.structuredContent.mode, "normal");
    assert.match(result.structuredContent.instructions, /During discovery/);
  } finally {
    await client.close();
    await server.close();
  }
});
