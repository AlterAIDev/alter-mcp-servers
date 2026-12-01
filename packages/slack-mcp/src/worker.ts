// Cloudflare Worker entry for the hosted, multi-user Slack MCP server. See README, "Host on Cloudflare".
import { OAuthProvider } from "@cloudflare/workers-oauth-provider";

import { createAlterCaller, loadConfig } from "./alter.js";
import { type HostedEnv, hostedWorker } from "./hosted.js";
import { SERVER_NAME, createSlackServer } from "./server.js";

type Env = Omit<HostedEnv, "OAUTH_PROVIDER">;

export default hostedWorker<Env>((options) => new OAuthProvider(options), {
  title: "Alter Slack MCP",
  accountName: "Slack",
  provider: "slack",
  makeServer(env, grantId) {
    // grantId is the signed-in person's own Slack connection, pinned at sign-in.
    const caller = createAlterCaller(loadConfig({ ALTER_AGENT_API_KEY: env.ALTER_AGENT_API_KEY, ALTER_GRANT_ID: grantId }), "slack", SERVER_NAME);
    return { server: createSlackServer(caller), close: () => caller.close() };
  },
});
