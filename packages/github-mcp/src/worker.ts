// Cloudflare Worker entry for the hosted, multi-user GitHub MCP server. See README, "Host on Cloudflare".
import { OAuthProvider } from "@cloudflare/workers-oauth-provider";

import { createAlterCaller, loadConfig } from "./alter.js";
import { type HostedEnv, hostedWorker } from "./hosted.js";
import { SERVER_NAME, createGitHubServer } from "./server.js";

type Env = Omit<HostedEnv, "OAUTH_PROVIDER">;

export default hostedWorker<Env>((options) => new OAuthProvider(options), {
  title: "Alter GitHub MCP",
  accountName: "GitHub",
  provider: "github",
  makeServer(env, grantId) {
    // grantId is the signed-in person's own GitHub connection, pinned at sign-in.
    const caller = createAlterCaller(loadConfig({ ALTER_AGENT_API_KEY: env.ALTER_AGENT_API_KEY, ALTER_GRANT_ID: grantId }), "github", SERVER_NAME);
    return { server: createGitHubServer(caller), close: () => caller.close() };
  },
});
