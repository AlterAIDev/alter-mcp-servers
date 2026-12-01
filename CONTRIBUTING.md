# Contributing

Pull requests are welcome.

## Development

```bash
pnpm install
pnpm typecheck
pnpm test     # also checks that shared files are identical across every server
pnpm build
```

Node 20 or later. Tests use Node's built-in test runner against a fake Alter client, so they need no Alter or provider accounts.

## Build your own MCP server

These servers are a pattern, not a fixed set: an MCP server that holds only an Alter agent key and reaches the provider through Alter. You can build one for any of the [130+ providers Alter supports](https://alterauth.com/integrations/), here or in your own codebase.

### In this repository

Copy the server closest to what you need, then:

1. Rename the folder (`packages/<name>-mcp`), the package (`@alter-ai/<name>-mcp`), `mcpName` in `package.json`, `server.json`, and `SERVER_NAME` in `src/server.ts`.
2. Keep `src/alter.ts`, `src/hosted.ts`, `src/media.ts` (for servers that attach media), `tests/hosted.test.ts`, and `tests/tool-rules.test.ts` identical to the other servers. Every server carries an identical copy so each publishes independently; `pnpm test` (`scripts/check-shared.mjs`) fails if any copy drifts or is missing.
3. Write the tools in `src/server.ts`. Each calls the provider's official API through `caller.proxy` — never with a provider token of its own — and keeps tool descriptions honest about what is held for approval and what the tool cannot do.
4. Add unit tests for every tool change against a fake Alter client, plus a renderer case in `packages/slack-approvals` if held writes should show formatted previews in Slack.
5. Add the server and its tools to the Servers catalog in [README.md](README.md#servers).

`pnpm test` holds every server to the same rules MCP directories and trust indexes check:

- every tool has a `snake_case` name, a title, a description, and an object input schema;
- every tool sets `readOnlyHint`, `destructiveHint`, `idempotentHint`, and `openWorldHint` to `true` or `false`, and a read-only tool is never destructive;
- a server whose tools change anything also offers a read-only `check_approval`;
- `package.json` names, describes, licenses, and sets `mcpName` on the package, and `server.json` matches it for the Official MCP Registry;
- the package README carries the **Built with Alter** badge and link;
- the root `README.md` catalog lists the server with its exact set of tools.

### In your own codebase

The pattern needs no code from this repository. Give your MCP server an Alter agent key and send each provider request through the Alter SDK (`agent.proxyRequest` in TypeScript, `agent.proxy_request` in Python): Alter holds the credential, applies your policies, holds what needs approval, and records every call. See [Build a multi-user server](https://docs.alterauth.com/guides/build-a-multi-user-server) or let the [Alter MCP server](https://docs.alterauth.com/mcp) guide your AI client.
