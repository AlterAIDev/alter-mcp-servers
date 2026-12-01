// Cloudflare Worker entry for the hosted, multi-user Jira MCP server. See README, "Host on Cloudflare".
import { OAuthProvider } from "@cloudflare/workers-oauth-provider";

import { createAlterCaller, loadConfig } from "./alter.js";
import { type HostedEnv, hostedWorker } from "./hosted.js";
import { SERVER_NAME, createJiraServer } from "./server.js";

type Env = Omit<HostedEnv, "OAUTH_PROVIDER">;

export default hostedWorker<Env>((options) => new OAuthProvider(options), {
  title: "Alter Jira MCP",
  accountName: "Jira",
  provider: "atlassian",
  makeServer(env, grantId) {
    // grantId is the signed-in person's own Atlassian connection, pinned at sign-in.
    const caller = createAlterCaller(loadConfig({ ALTER_AGENT_API_KEY: env.ALTER_AGENT_API_KEY, ALTER_GRANT_ID: grantId }), "atlassian", SERVER_NAME);
    return { server: createJiraServer(caller), close: () => caller.close() };
  },
});
