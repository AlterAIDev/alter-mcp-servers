# Multi-User MCP Servers

[![Built with Alter](https://img.shields.io/badge/Built_with-Alter-111111?style=flat)](https://alterauth.com?utm_source=github&utm_medium=readme&utm_campaign=multi-user-mcp-servers)
[![M8ven Score](https://m8ven.ai/badge/mcp/alteraidev-alter-mcp-servers-vx7xd3?v=335b03864009feac496fd76712331866)](https://m8ven.ai/mcp/alteraidev-alter-mcp-servers-vx7xd3?s=readme)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Shared service accounts are why multi-user agents fail security review.** These MCP servers **never hold the provider token**. The same server serves Alice and Bob with full isolation, human approvals the AI client cannot skip, and an audit row that names the person.

Twelve open-source, multi-user MCP servers — **Gmail**, **Google Calendar**, **Google Drive**, **Slack**, **GitHub**, **Linear**, **Jira**, **HubSpot**, **Stripe**, **Notion**, **LinkedIn**, and **X** — run locally or hosted on Cloudflare Workers with OAuth 2.1 sign-in. The same pattern works for any of the [130+ providers Alter supports](https://alterauth.com/integrations/): copy a server, point its tools at the provider's official API, and [Alter](https://alterauth.com?utm_source=github&utm_medium=readme&utm_campaign=multi-user-mcp-servers) handles credentials, policies, approvals, and audit.

## Two users, one server, full isolation

<!-- Drop the 60-90s GitHub-hosted MP4/GIF demo right here after recording with docs/demo-script.md -->

```text
Same hosted MCP server URL:  https://alter-gmail-mcp.<your-org>.workers.dev/mcp
Secrets on the server:       ALTER_AGENT_API_KEY + ALTER_SIGNIN_KEY (zero provider tokens)

1. Alice signs in via your OIDC IdP  ──▶  "Search Q4 budget emails"  ──▶  Sees ONLY Alice's inbox
2. Bob signs in via your OIDC IdP    ──▶  "Search Q4 budget emails"  ──▶  Sees ONLY Bob's inbox
3. Alice's agent calls send_email    ──▶  Held by Alter policy       ──▶  Alice approves in Wallet / Slack
4. Alter executes the exact email    ──▶  Audit log records          ──▶  user: alice@acme.com · tool: send_email · approved
```

> Want to record or run this 75-second two-user walkthrough yourself? Follow [docs/demo-script.md](docs/demo-script.md).

## What the server holds vs. never holds

| What the MCP server holds | What the MCP server **never** holds |
|---|---|
| Only an [Alter](https://alterauth.com?utm_source=github&utm_medium=readme&utm_campaign=multi-user-mcp-servers) agent key (`ALTER_AGENT_API_KEY`) | Gmail, Slack, GitHub, Jira, HubSpot, Stripe, Notion, or any other provider OAuth tokens |
| When hosted on Cloudflare: an Alter sign-in key (`ALTER_SIGNIN_KEY`) and hashed per-user session tokens in KV | User passwords or your identity provider's client secret |
| Zero persistent provider credentials on disk, in env vars, or in Workers KV | Shared service-account keys that mix Alice's and Bob's access |

Alter stores each person's provider credential, injects it per request after verifying policy, holds risky calls until a human approves them, and writes every call to the audit log with the user, agent, and tool.

## Servers

| Server | Package | Tools | Held for approval under the recommended policy |
|---|---|---|---|
| [Gmail](packages/gmail-mcp) | `@alter-ai/gmail-mcp` | `search_emails`, `read_email`, `create_draft`, `send_email`, `check_approval` | Sends |
| [LinkedIn](packages/linkedin-mcp) | `@alter-ai/linkedin-mcp` | `get_profile`, `create_post`, `comment_on_post`, `react_to_post`, `check_approval` | Posts, comments and reactions |
| [X (Twitter)](packages/x-mcp) | `@alter-ai/x-mcp` | `get_profile`, `search_posts`, `get_mentions`, `create_post`, `like_post`, `repost`, `check_approval` | Posts, likes and reposts |
| [Notion](packages/notion-mcp) | `@alter-ai/notion-mcp` | `search`, `read_page`, `query_database`, `create_page`, `append_to_page`, `update_page`, `edit_page`, `create_database`, `add_database_columns`, `move_page`, `trash_page`, `restore_page`, `add_comment`, `check_approval` | Deletes and moves; optional: new pages and comments |
| [Slack](packages/slack-mcp) | `@alter-ai/slack-mcp` | `list_channels`, `read_channel`, `read_thread`, `list_users`, `get_user`, `post_message`, `send_dm`, `update_message`, `add_reaction`, `check_approval` | Channel posts, DMs and edits |
| [Google Calendar](packages/google-calendar-mcp) | `@alter-ai/google-calendar-mcp` | `list_calendars`, `list_events`, `get_event`, `check_free_busy`, `create_event`, `update_event`, `respond_to_event`, `check_approval` | Event creates, updates and RSVPs |
| [Google Drive](packages/google-drive-mcp) | `@alter-ai/google-drive-mcp` | `search_files`, `get_file`, `read_file`, `list_permissions`, `create_file`, `share_file`, `check_approval` | Sharing and permission changes |
| [GitHub](packages/github-mcp) | `@alter-ai/github-mcp` | `list_repos`, `search_issues`, `get_issue`, `list_pull_requests`, `get_pull_request`, `get_file_contents`, `create_issue`, `comment_on_issue`, `create_pull_request`, `merge_pull_request`, `check_approval` | Comments, PRs and merges |
| [Linear](packages/linear-mcp) | `@alter-ai/linear-mcp` | `get_viewer`, `list_teams`, `search_issues`, `get_issue`, `create_issue`, `update_issue`, `add_comment`, `check_approval` | Issue creates, updates and comments |
| [Jira](packages/jira-mcp) | `@alter-ai/jira-mcp` | `list_sites`, `list_projects`, `search_issues`, `get_issue`, `list_transitions`, `create_issue`, `update_issue`, `add_comment`, `transition_issue`, `check_approval` | Issue creates, updates, comments and transitions |
| [HubSpot](packages/hubspot-mcp) | `@alter-ai/hubspot-mcp` | `search_records`, `list_records`, `get_record`, `create_contact`, `update_contact`, `create_deal`, `update_deal`, `create_ticket`, `update_ticket`, `check_approval` | Contact, deal and ticket writes |
| [Stripe](packages/stripe-mcp) | `@alter-ai/stripe-mcp` | `get_balance`, `search_customers`, `get_customer`, `list_invoices`, `list_subscriptions`, `list_payment_intents`, `create_customer`, `create_invoice`, `send_invoice`, `create_refund`, `check_approval` | Refunds, invoices and customer creates |

**Which MCP server do you want next?** Candidates we're evaluating next: **Salesforce**, **Microsoft Teams / Outlook**, **Zendesk**, **Confluence**, and **Figma**. [Request a server](https://github.com/AlterAIDev/multi-user-mcp-servers/issues/new?template=request-mcp-server.yml) or vote in [Discussions](https://github.com/AlterAIDev/multi-user-mcp-servers/discussions).

Gmail sends and drafts carry your Gmail signature and attachments; LinkedIn posts take images or a video, and X posts take images, a GIF or a video. Files come from a public URL, or a local file when the server runs on your computer, and the approver sees where each one came from. Every server uses only the provider's official API.

## Recommended starting policy

Start with three rules enforced on Alter's side — **allow reads, approve every send, block deletes**. Because Alter classifies operations by family (`read`, `write`, `send`, `delete`, `admin`), these rules cover every tool that reaches that operation and cannot be bypassed by prompt injection or a misbehaving MCP client:

```bash
# 1. Require human approval before anything is sent (expires after 24h)
echo '{"effect": "require_approval", "when": {"match": {"families": ["send"]}}, "approval": {"channels": ["email"], "expires_in_seconds": 86400}}' | \
  alter policy rules create --app <app-id> --agent <agent-id> --type require_approval --body - --name "Approve every send"

# 2. Block every delete operation outright
echo '{"when": {"family": ["delete"]}, "effect": "deny"}' | \
  alter policy rules create --app <app-id> --agent <agent-id> --body - --name "Block deletes"
```

Reads (`search_emails`, `read_email`, `search`, `read_page`, `get_profile`, etc.) run automatically with no prompt fatigue. On Notion, where trashed pages can be restored, the package README also shows holding `delete` and `admin` (moves) for approval instead of hard-blocking deletes.

## Quick start (<10 minutes)

**Quickest: let your AI client run the setup.** Add the [Alter MCP server](https://docs.alterauth.com/mcp) to Claude Code, Cursor, or any MCP client, then ask *"Set up the Gmail MCP server from github.com/AlterAIDev/multi-user-mcp-servers, with sends held for my approval."* It walks through each Alter step with the `alter` CLI and skips anything already configured:

```bash
claude mcp add --transport http alter-onboarding https://mcp.alterauth.com/mcp
```

**What gets set up** (same six steps for every server; each package README has the exact commands):

1. **An Alter app with an OIDC identity provider** (Auth0, Okta, Microsoft Entra ID, WorkOS, Clerk, or any OIDC provider) so each user delegates their own account. Need a 5-minute test setup? See [docs/idp-quickstart.md](docs/idp-quickstart.md) (Auth0 / Okta free tier).
2. **The provider** added to the app with your OAuth client and the scopes below.
3. **An agent** with those scopes — its key (`api_key`) is the only secret the server holds.
4. **User delegation** — connect your account and delegate it to the agent.
5. **The recommended starting policy** above (approve sends, block deletes, allow reads).
6. **Connect your MCP client** locally or host on Cloudflare Workers for your whole team.

| Server | Provider in Alter | Scopes |
|---|---|---|
| [Gmail](packages/gmail-mcp#set-up) | `google` | `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/gmail.compose` |
| [LinkedIn](packages/linkedin-mcp#set-up) | `linkedin` | `openid`, `profile`, `email`, `w_member_social` |
| [X](packages/x-mcp#set-up) | `twitter` | `tweet.read`, `tweet.write`, `users.read`, `like.write`, `media.write`, `offline.access` |
| [Notion](packages/notion-mcp#set-up) | `notion` | None; the agent's entry is the placeholder `notion` |
| [Slack](packages/slack-mcp#set-up) | `slack` | `channels:read`, `groups:read`, `im:read`, `mpim:read`, `channels:history`, `groups:history`, `im:history`, `mpim:history`, `users:read`, `chat:write`, `im:write`, `reactions:write` |
| [Google Calendar](packages/google-calendar-mcp#set-up) | `google` | `https://www.googleapis.com/auth/calendar.readonly`, `https://www.googleapis.com/auth/calendar.events` |
| [Google Drive](packages/google-drive-mcp#set-up) | `google` | `https://www.googleapis.com/auth/drive.readonly`, `https://www.googleapis.com/auth/drive.file` |
| [GitHub](packages/github-mcp#set-up) | `github` | `repo`, `read:user` |
| [Linear](packages/linear-mcp#set-up) | `linear` | `read`, `write`, `issues:create`, `comments:create` |
| [Jira](packages/jira-mcp#set-up) | `atlassian` | `read:jira-work`, `write:jira-work`, `read:jira-user`, `offline_access` |
| [HubSpot](packages/hubspot-mcp#set-up) | `hubspot` | `crm.objects.contacts.read`, `crm.objects.contacts.write`, `crm.objects.companies.read`, `crm.objects.companies.write`, `crm.objects.deals.read`, `crm.objects.deals.write`, `tickets` |
| [Stripe](packages/stripe-mcp#set-up) | `stripe` | `read_write` |

**Run locally** (until the first npm release lands, build from source; after `0.1.0` publishes to npm, `npx -y @alter-ai/gmail-mcp` works directly):

```bash
git clone https://github.com/AlterAIDev/multi-user-mcp-servers && cd multi-user-mcp-servers
pnpm install && pnpm build
claude mcp add gmail --env ALTER_AGENT_API_KEY=<agent key> -- node "$PWD/packages/gmail-mcp/dist/index.js"
```

To host a single multi-user server for your team — where Alice and Bob each sign in and use their own account — follow **Host on Cloudflare** in any package README. Approve held requests from Alter's email in the Alter Wallet, or in Slack with [`slack-approvals`](packages/slack-approvals).

## Enterprise / Company IdP

- **Works with any OIDC IdP:** Okta, Microsoft Entra ID, Auth0, WorkOS, Clerk, or any standard OIDC provider.
- **Company-wide policy, audit to SIEM, and on-prem vault → [Alter](https://alterauth.com?utm_source=github&utm_medium=readme&utm_campaign=multi-user-mcp-servers).**
- **Talk to us if you want this connected to your company IdP:** **[Book a 20-minute architecture review](https://alterauth.com?utm_source=github&utm_medium=readme&utm_campaign=multi-user-mcp-servers)** or email [founders@alterauth.com](mailto:founders@alterauth.com).

## Companion

| Package | What it does |
|---|---|
| [Slack approvals](packages/slack-approvals) | A Cloudflare Worker that posts each request Alter holds for approval to a Slack channel, showing exactly what will be sent, with Approve and Deny buttons. Works with every server above. |

## Why build an MCP server this way

- **No token on the machine running the agent.** A leaked agent key reaches only what its policies allow, and you can revoke it in one place.
- **Approvals the AI client cannot skip.** Alter holds a matching request on its side and runs exactly what the approver saw, once. A prompt or a misbehaving client cannot route around it.
- **Rules per operation, not per tool.** Alter classifies each provider operation (read, write, send, delete, payment, admin), so one rule such as "approve every send" or "block every delete" covers every tool that reaches it.
- **Per-person audit trail.** Every call, approval, and denial is recorded with the person, the agent, and the tool.
- **Official APIs only.** No browser automation or scraping.

## How it works

```text
AI client  ──MCP──▶  @alter-ai/gmail-mcp  ──agent key──▶  Alter  ──Google token──▶  Gmail API
                     (holds no token)                     policy, approvals, audit
```

## Build your own MCP server

These servers are a pattern, not a fixed set: an MCP server that holds only an Alter agent key and reaches the provider through Alter. You can build one for any of the [130+ providers Alter supports](https://alterauth.com/integrations/), here or in your own codebase.

**In this repository.** Copy the server closest to what you need, then:

1. Rename the folder (`packages/<name>-mcp`), the package (`@alter-ai/<name>-mcp`), `mcpName` in `package.json`, `server.json`, and `SERVER_NAME` in `src/server.ts`.
2. Keep `src/alter.ts`, `src/hosted.ts`, `tests/hosted.test.ts`, and `tests/tool-rules.test.ts` identical to the other servers. They handle calls through Alter, approvals, hosted sign-in, two-user isolation tests, and the directory rules, and `pnpm test` fails if a copy drifts or is missing.
3. Write the tools in `src/server.ts`. Each calls the provider's official API through `caller.proxy`; Alter adds the credential and applies your policies.
4. Add the server and its tools to the [Servers](#servers) table.

`pnpm test` then holds the new server to the same rules as the others, the ones MCP directories and trust indexes check:

- every tool has a snake_case name, a title, a description, and an object input schema;
- every tool sets `readOnlyHint`, `destructiveHint`, `idempotentHint`, and `openWorldHint` to true or false, and a read-only tool is never destructive;
- a server whose tools change anything also offers `check_approval`;
- `package.json` names, describes, licenses, and sets `mcpName` on the package, and `server.json` matches it for the Official MCP Registry;
- the package README carries the Built with Alter badge;
- the Servers table lists the server with exactly its tools.

**In your own codebase.** The pattern needs no code from this repository. Give your MCP server an Alter agent key and send each provider request through the Alter SDK (`agent.proxyRequest` in TypeScript, `agent.proxy_request` in Python): Alter holds the credential, applies your policies, holds what needs approval, and records every call. [Build a multi-user server](https://docs.alterauth.com/guides/build-a-multi-user-server) walks through it, and the [Alter MCP server](https://docs.alterauth.com/mcp) can guide your AI client.

## How sign-in works on a hosted server

A hosted server uses the MCP standard's own authorization flow ([OAuth 2.1, as the MCP specification defines it](https://modelcontextprotocol.io/specification/draft/basic/authorization)). It is not tied to any one client: Claude (web, desktop and Claude Code) and other MCP clients that support remote servers with OAuth sign in the same way. Clients register themselves, through Dynamic Client Registration or a Client ID Metadata Document, so there is nothing to set up per client.

The server is the sign-in service the client talks to, but it does not run the login. It hands that to Alter, which uses the identity provider configured on your Alter app (Clerk, Auth0, Okta, WorkOS, Entra ID, or any OIDC provider).

```text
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
pnpm test     # also checks that shared files are identical across every server
pnpm build
```

Node 20 or later. Tests use Node's built-in test runner against a fake Alter client. See [CHANGELOG.md](CHANGELOG.md) for what we shipped.

## Security

See [SECURITY.md](SECURITY.md). Report vulnerabilities privately, never in a public issue.

## License

[MIT](LICENSE)
