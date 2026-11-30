# Multi-User MCP servers

[![M8ven Score](https://m8ven.ai/badge/mcp/alteraidev-alter-mcp-servers-vx7xd3?v=335b03864009feac496fd76712331866)](https://m8ven.ai/mcp/alteraidev-alter-mcp-servers-vx7xd3?s=readme)

Open-source MCP servers for AI agents where **the server never holds the provider token** and risky actions **wait for a person's approval**. Each server holds only an [Alter](https://alterauth.com) agent key. Alter stores the provider credential, adds it to each request, enforces the policies set on the agent, holds what needs approval, and records every call.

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

## Set up Alter and a server

Every server is set up the same way. This section is the overview; each package README has the exact commands for its provider, and every Alter step can also be done in the [Alter portal](https://portal.alterauth.com).

**Before you start**

- An [Alter](https://alterauth.com) account and the [`alter` CLI](https://docs.alterauth.com/reference/cli), version 0.10 or later.
- An identity provider for your Alter app: Auth0, Clerk, Okta, WorkOS or any OIDC provider.
- A developer app at the provider: a Google Cloud OAuth client, a LinkedIn app, an X app or a Notion public connection.
- Node 20 or later. To host a server for your team, a Cloudflare account.

**Steps**

1. **Create an Alter app with an identity provider.** An agent acts only on an account a person delegated to it, so Alter has to know who you are. See [identity providers](https://docs.alterauth.com/admin/identity-provider).
2. **Add the provider to the app** with your own OAuth client and the scopes in the table below. Alter stores the provider credential; the server never receives it.
3. **Create an agent** with the same scopes (`alter agents create`). Its key is printed once, in the `api_key` field, and it is the only secret a local server holds.
4. **Connect your account and delegate it to the agent** (`alter connect create --provider <provider> --agent <agent name>`), then approve at the `connect_url` it prints. On a hosted server, each person connects their own account when they first sign in.
5. **Add the recommended policies** from the package README, so risky actions wait for a person and deletes are blocked or held. Alter enforces them on its side, so the AI client cannot skip them.
6. **Run the server** locally or hosted (below) and add it to your MCP client.
7. **Approve held requests** from Alter's email in the Alter Wallet, or in Slack with [`slack-approvals`](packages/slack-approvals). The agent can call `check_approval` to see what happened.

**What each server needs**

| Server | Provider in Alter | Scopes for the provider and the agent | Recommended policy |
|---|---|---|---|
| [Gmail](packages/gmail-mcp#set-up) | `google` | `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/gmail.compose` | Approve every send; block deletes |
| [LinkedIn](packages/linkedin-mcp#set-up) | `linkedin` | `openid`, `profile`, `email`, `w_member_social` | Approve posts, comments and reactions; block deletes |
| [X](packages/x-mcp#set-up) | `twitter` | `tweet.read`, `tweet.write`, `users.read`, `like.write`, `media.write`, `offline.access` | Approve posts, likes and reposts; block deletes |
| [Notion](packages/notion-mcp#set-up) | `notion` | None: Notion grants carry no scopes, so the agent's entry is the placeholder `notion` | Approve deletes and moves; optionally new pages and comments |

**Run it locally or host it**

| | Local (stdio) | Hosted (Cloudflare Worker) |
|---|---|---|
| Who uses it | You, from an MCP client on your computer | Everyone on the Worker's `ALLOWED_USERS` list, each through their own account |
| What the server holds | The agent key (`ALTER_AGENT_API_KEY`) | The agent key, plus an app key for sign-in (`ALTER_SIGNIN_KEY`, scopes `idp_users:read,idp_users:write,connect:initiate,grants:write`) |
| Clients | Any MCP client that runs a local command | claude.ai, Claude Desktop, Claude Code and any client that supports remote servers with OAuth |
| How | Build, then add the command below to your client | `npx wrangler deploy` from the package, set the secrets, then connect clients to `https://alter-<server>-mcp.<your-subdomain>.workers.dev/mcp`. See the package's "Host on Cloudflare" |

The packages are not on npm yet, so build from source and point your client at the built file:

```bash
git clone https://github.com/AlterAIDev/alter-mcp-servers
cd alter-mcp-servers
pnpm install && pnpm build
claude mcp add gmail --env ALTER_AGENT_API_KEY=<agent key> -- node "$PWD/packages/gmail-mcp/dist/index.js"
```

Other clients take the same command and environment in their `mcpServers` config. Once the packages are on npm, `npx -y @alter-ai/<server>-mcp` replaces the `node` path.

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
