# steward-mcp

An MCP stdio server that exposes Steward's concise engineering kernel through
a user-invoked prompt and a read-only tool. It shares configuration and
instruction generation with the Claude, Codex, and Pi adapters.

It exposes:

- prompt `steward`, with optional `normal` or `build` mode;
- tool `steward_instructions`, returning text plus
  `{ mode, instructions }` structured content.

MCP has no portable always-on instruction primitive. A host must invoke the
prompt or tool when it wants Steward context.

## Run

```bash
cd steward-mcp
npm install
node index.js
```

Example client configuration from the repository root:

```json
{
  "mcpServers": {
    "steward": {
      "command": "node",
      "args": ["steward-mcp/index.js"]
    }
  }
}
```

`STEWARD_DEFAULT_MODE` and `~/.config/steward/config.json` use the same
resolution rules as every other supported adapter.
