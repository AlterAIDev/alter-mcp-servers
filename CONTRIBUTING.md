# Contributing

Pull requests are welcome.

- Run `pnpm typecheck`, `pnpm test` and `pnpm build` before opening one.
- `src/alter.ts`, `src/hosted.ts`, `src/media.ts` (servers that attach media), `tests/hosted.test.ts`, and `tests/tool-rules.test.ts` are shared: every server carries an identical copy so each publishes on its own. Change all copies together; `pnpm test` fails if one differs or is missing.
- To add a server, follow [Build your own MCP server](README.md#build-your-own-mcp-server). `tests/tool-rules.test.ts` checks its tools, its `package.json` (including `mcpName`), its `server.json` manifest, its Built with Alter README badge, and its row in the root README.
- New tools must call the provider through Alter (`AlterCaller.proxy`), never with a token of their own, and must use the provider's official API.
- Add a test for every tool change. Tests use a fake Alter client, so they need no account.
- Keep tool descriptions honest about what is held for approval and what the tool cannot do.
