# Recording the 75-Second Two-User Isolation Demo

This script produces the canonical **two users, same server, different results, approval gate, per-person audit row** video/GIF for the root [README.md](../README.md) and launch posts (X, `r/mcp`, `r/MCPservers`).

Start with **Gmail** (`@alter-ai/gmail-mcp`) because it is ready to deploy today, then reuse the exact same four-beat structure for Slack, Google Calendar, Google Drive, and GitHub.

## Prerequisites (10 minutes)

1. Deploy one hosted Worker from `packages/gmail-mcp`:
   ```bash
   cd packages/gmail-mcp
   npx wrangler deploy
   npx wrangler secret put ALTER_AGENT_API_KEY
   npx wrangler secret put ALTER_SIGNIN_KEY
   npx wrangler secret put ALLOWED_USERS   # e.g. alice@demo.com,bob@demo.com
   ```
2. Set the recommended starting policy on the agent:
   - **Approve every send** (`families: ["send"]`)
   - **Block deletes** (`family: ["delete"]`)
3. Optionally deploy [`packages/slack-approvals`](../packages/slack-approvals) so the approval card appears cleanly in Slack (or use the Alter Wallet tab).
4. Prepare two test accounts connected to the **same** agent via your OIDC IdP ([idp-quickstart.md](idp-quickstart.md)):
   - **Alice:** has an email with subject `Q4 Security Budget — Confidential`.
   - **Bob:** has an email with subject `Q4 Marketing Budget — Draft` (and does **not** have Alice's thread).
5. Open two MCP clients (e.g., two Chrome profiles on `claude.ai`, or two Claude Code terminals) side by side, both pointed at the **exact same Worker URL** (`https://alter-gmail-mcp.<subdomain>.workers.dev/mcp`).

## Shot List (Target: 60–90 seconds)

| Time | On Screen | Visual Proof / Callout |
|---|---|---|
| `0:00 – 0:12` | Split screen: **Alice** (left) and **Bob** (right). Briefly highlight the connector URL on both sides plus `wrangler secret list` showing only `ALTER_AGENT_API_KEY`, `ALTER_SIGNIN_KEY`, and `ALLOWED_USERS`. | **Caption:** *Same hosted MCP server. Zero Google tokens on the server.* |
| `0:12 – 0:32` | Run the exact same prompt in both windows: `"Search my emails for Q4 budget"`. | Alice receives `Q4 Security Budget — Confidential`. Bob receives `Q4 Marketing Budget — Draft` (zero leak of Alice's mail). |
| `0:32 – 0:55` | In Alice's window, prompt: `"Send an email to bob@demo.com saying the budget is approved."` Tool returns `Held for approval — nothing has been sent.` Switch to Alter Wallet (or Slack `#approvals`) showing exact From/To/Subject/Body; click **Approve**. Run `check_approval` → `Approved and done`. | **Caption:** *Approval enforced by Alter — the AI client cannot skip it.* |
| `0:55 – 1:15` | Open Alter's **Audit Log**. Highlight the rows for `search_emails` (Alice), `search_emails` (Bob), and `send_email` (Alice, approved). | **Caption:** *Every call audited with the exact person, tool, and policy decision.* |

## Exporting & Embedding in GitHub

1. Record at `1920x1080` (30 fps), trim dead air, and keep total length **under 85 seconds** so it auto-loops cleanly on X and Reddit.
2. Open an edit on [README.md](../README.md) in GitHub's web editor (or a PR comment) and drag-and-drop the `.mp4` so GitHub hosts it natively with an inline HTML5 player.
3. Paste the resulting GitHub asset URL directly under `## Two users, one server, full isolation` in [README.md](../README.md), replacing the `<!-- Drop the 60-90s GitHub-hosted MP4/GIF demo right here ... -->` comment.
4. For the X and Reddit posts, upload the `.mp4` natively (never as a bare link) and put the GitHub repo URL in the first reply / post body.
