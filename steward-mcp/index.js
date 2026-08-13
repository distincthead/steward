#!/usr/bin/env node
// Run Steward as an MCP stdio server.

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { createStewardServer } from "./server.js";

await createStewardServer().connect(new StdioServerTransport());
