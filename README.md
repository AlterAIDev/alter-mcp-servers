# Multi-User MCP servers

[![M8ven Score](https://m8ven.ai/badge/mcp/alteraidev-alter-mcp-servers-vx7xd3?v=335b03864009feac496fd76712331866)](https://m8ven.ai/mcp/alteraidev-alter-mcp-servers-vx7xd3?s=readme)

Open-source, multi-user MCP servers, run locally or hosted as remote servers with OAuth sign-in. **The server never holds the provider token**, and risky actions **wait for a person's approval**. Each server holds only an [Alter](https://alterauth.com) agent key. Alter stores the provider credential, adds it to each request, enforces the policies set on the agent, holds what needs approval, and records every call.

This repository has ready-made servers for Gmail, Notion, LinkedIn and X. The same pattern works for any of the [130+ providers Alter supports](https://alterauth.com/integrations/): copy a server and point its tools at the provider's API, and Alter handles the credential, the policies, the approvals and the audit trail. See [Build your own](#build-your-own-mcp-server).

## Servers

| Server | Package | Tools | Held for approval under the recommended policy |
|---|---|---|---|
| [Gmail](packages/gmail-mcp) | `@alter-ai/gmail-mcp` | `search_emails`, `read_email`, `create_draft`, `send_email`, `check_approval` | Sends |
| [LinkedIn](packages/linkedin-mcp) | `@alter-ai/linkedin-mcp` | `get_profile`, `create_post`, `comment_on_post`, `react_to_post`, `check_approval` | Posts, comments and reactions |
| [X (Twitter)](packages/x-mcp) | `@alter-ai/x-mcp` | `get_profile`, `search_posts`, `get_mentions`, `create_post`, `like_post`, `repost`, `check_approval` | Posts, likes and reposts |
| [Notion](packages/notion-mcp) | `@alter-ai/notion-mcp` | `search`, `read_page`, `query_database`, `create_page`, `append_to_page`, `update_page`, `edit_page`, `create_database`, `add_database_columns`, `move_page`, `trash_page`, `restore_page`, `add_comment`, `check_approval` | Deletes and moves; optional: new pages and comments |

Gmail sends and drafts carry your Gmail signature and attachments; LinkedIn posts take images or a video, and X posts take images, a GIF or a video. Files come from a public URL, or a local file when the server runs on your computer, and the approver sees where each one came from.

Every server uses only the provider's official API. The recommended policy blocks deletes on Gmail, LinkedIn and X, and holds them for approval on Notion, where trashed pages can be restored. Each package README lists its tools in detail, with the setup and the policies.

## Companion

| Package | What it does |
|---|---|
| [Slack approvals](packages/slack-approvals) | A Cloudflare Worker that posts each request Alter holds for approval to a Slack channel, showing exactly what will be sent, with Approve and Deny buttons. Works with every server above. |

## Why build an MCP server this way

- **No token on the machine running the agent.** A leaked agent key reaches only what its policies allow, and you can revoke it in one place.
- **Approvals the AI client cannot skip.** Alter holds a matching request on its side and runs exactly what the approver saw, once. A prompt or a misbehaving client cannot route around it.
- **Rules per operation, not per tool.** Alter classifies each provider operation (read, write, send, delete, payment, admin), so one rule such as "approve every send" or "block every delete" covers every tool that reaches it.
- **An audit trail.** Every call, approval and denial is recorded with the agent and the tool.
- **Official APIs only.** No browser automation or scraping.

## How it works

```
AI client  ──MCP──▶  @alter-ai/gmail-mcp  ──agent key──▶  Alter  ──Google token──▶  Gmail API
                     (holds no token)                     policy, approvals, audit
```

## Set up

**Quickest: let your AI client do it.** Add the [Alter MCP server](https://docs.alterauth.com/mcp) to Claude Code, Cursor or any MCP client, then ask it to set up the server you want, for example *"Set up the Gmail MCP server from github.com/AlterAIDev/multi-user-mcp-servers, with sends held for my approval."* It walks your client through each Alter step with the `alter` CLI and skips anything already set up.

```bash
claude mcp add --transport http alter-onboarding https://mcp.alterauth.com/mcp
```

**What gets set up.** The same six steps for every server; each package README has the exact commands.

1. An Alter app with an identity provider (Auth0, Clerk, Okta, WorkOS or any OIDC provider), so you can delegate your account to an agent.
2. The provider, added to the app with your own OAuth client and the scopes below.
3. An agent with the same scopes. Its key, printed once in the `api_key` field, is the only secret the server holds.
4. Your account, connected and delegated to the agent.
5. The recommended policies, so risky actions wait for your approval.
6. The server, added to your MCP client.

| Server | Provider in Alter | Scopes |
|---|---|---|
| [Gmail](packages/gmail-mcp#set-up) | `google` | `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/gmail.compose` |
| [LinkedIn](packages/linkedin-mcp#set-up) | `linkedin` | `openid`, `profile`, `email`, `w_member_social` |
| [X](packages/x-mcp#set-up) | `twitter` | `tweet.read`, `tweet.write`, `users.read`, `like.write`, `media.write`, `offline.access` |
| [Notion](packages/notion-mcp#set-up) | `notion` | None; the agent's entry is the placeholder `notion` |

**Run it.** The packages are not on npm yet, so build from source:

```bash
git clone https://github.com/AlterAIDev/multi-user-mcp-servers && cd multi-user-mcp-servers
pnpm install && pnpm build
claude mcp add gmail --env ALTER_AGENT_API_KEY=<agent key> -- node "$PWD/packages/gmail-mcp/dist/index.js"
```

To host a server for your team, where each person signs in and uses their own account, see the package's "Host on Cloudflare". Approve held requests from Alter's email in the Alter Wallet, or in Slack with [`slack-approvals`](packages/slack-approvals).

## Build your own MCP server

These servers are a pattern, not a fixed set: an MCP server that holds only an Alter agent key and reaches the provider through Alter. You can build one for any of the [130+ providers Alter supports](https://alterauth.com/integrations/), here or in your own codebase.

**In this repository.** Copy the server closest to what you need, then:

1. Rename the folder (`packages/<name>-mcp`), the package (`@alter-ai/<name>-mcp`) and `SERVER_NAME` in `src/server.ts`.
2. Keep `src/alter.ts`, `src/hosted.ts` and `tests/tool-rules.test.ts` identical to the other servers. They handle calls through Alter, approvals, hosted sign-in and the tool rules, and `pnpm test` fails if a copy drifts or is missing.
3. Write the tools in `src/server.ts`. Each calls the provider's official API through `caller.proxy`; Alter adds the credential and applies your policies.
4. Add the server and its tools to the [Servers](#servers) table.

`pnpm test` then holds the new server to the same rules as the others, the ones MCP directories and trust indexes check:

- every tool has a snake_case name, a title, a description and an object input schema;
- every tool sets `readOnlyHint`, `destructiveHint`, `idempotentHint` and `openWorldHint` to true or false, and a read-only tool is never destructive;
- a server whose tools change anything also offers `check_approval`;
- `package.json` names, describes and licenses the package;
- the Servers table lists the server with exactly its tools.

**In your own codebase.** The pattern needs no code from this repository. Give your MCP server an Alter agent key and send each provider request through the Alter SDK (`agent.proxyRequest` in TypeScript, `agent.proxy_request` in Python): Alter holds the credential, applies your policies, holds what needs approval and records every call. [Build a multi-user server](https://docs.alterauth.com/guides/build-a-multi-user-server) walks through it, and the [Alter MCP server](https://docs.alterauth.com/mcp) can guide your AI client.

## How sign-in works on a hosted server

A hosted server uses the MCP standard's own authorization flow ([OAuth 2.1, as the MCP specification defines it](https://modelcontextprotocol.io/specification/draft/basic/authorization)). It is not tied to any one client: Claude (web, desktop and Claude Code) and other MCP clients that support remote servers with OAuth sign in the same way. Clients register themselves, through Dynamic Client Registration or a Client ID Metadata Document, so there is nothing to set up per client.

The server is the sign-in service the client talks to, but it does not run the login. It hands that to Alter, which uses the identity provider configured on your Alter app (Clerk, Auth0, Okta, WorkOS or any OIDC provider).

```
MCP client ──opens in your browser──▶ MCP server: consent page
                                        "Allow <client> to use <server> as you?"
                                              │ Allow and sign in
                                              ▼
                                      Alter sign-in ──▶ your identity provider's login page
                                              │
                                      MCP server: checks ALLOWED_USERS, finds YOUR own
                                      connection through Alter (or offers to connect one)
                                              │
MCP client ◀──one-time code─────────── your browser returns to the client
MCP client ──code──▶ MCP server ──▶ an access token for this server, bound to that connection
```

**Who sees what**

| | The MCP client (Claude or another) | The MCP server | Alter | Your identity provider |
|---|---|---|---|---|
| The consent and sign-in pages | No: they go to your browser | Serves them | Runs the sign-in | Shows the login |
| Your password | No | No | No | Yes |
| Your identity-provider token | No | Briefly, to find your connection; kept encrypted only until sign-in finishes | Verifies it | Issues it |
| An access token for this server | Yes, and it works nowhere else | Issues it; stores only a hash | No | No |
| Your Gmail or LinkedIn credential | No | No | Holds it and adds it to each request | No |

The AI model never takes part in sign-in. It sees only the tools and what they return.

**Where the one-time code goes.** A web client receives it at its own callback address; the consent page shows that host, for example `claude.ai`. A local client such as Claude Code receives it on your computer at a `localhost` address, and the consent page warns that access is going to an app on this computer, so continue only if you just started connecting from it.

**After sign-in.** The client sends its access token with every tool call. The server checks it, acts through the one connection the token is bound to, and Alter applies your policies and records the call. Access tokens last an hour and the client refreshes them; you sign in again after 30 days, or after you reconnect your account in Alter.

**One caution.** Alter's sign-in is link-based: whoever started a sign-in gets its result. Start sign-ins only from your MCP client, and never finish a sign-in link someone sends you.

## Development

```bash
pnpm install
pnpm typecheck
pnpm test     # also checks that every server's src/alter.ts and src/hosted.ts are identical
pnpm build
```

Node 20 or later. Tests use Node's built-in test runner against a fake Alter client.

## Security

See [SECURITY.md](SECURITY.md). Report vulnerabilities privately, never in a public issue.

## License

[MIT](LICENSE)
