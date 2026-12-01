// Cloudflare Worker entry for the hosted, multi-user Google Drive MCP server. See README, "Host on Cloudflare".
import { OAuthProvider } from "@cloudflare/workers-oauth-provider";

import { createAlterCaller, loadConfig } from "./alter.js";
import { type HostedEnv, hostedWorker } from "./hosted.js";
import { SERVER_NAME, createGoogleDriveServer } from "./server.js";

type Env = Omit<HostedEnv, "OAUTH_PROVIDER">;

export default hostedWorker<Env>((options) => new OAuthProvider(options), {
  title: "Alter Google Drive MCP",
  accountName: "Google Drive",
  provider: "google",
  makeServer(env, grantId) {
    // grantId is the signed-in person's own Google connection, pinned at sign-in.
    const caller = createAlterCaller(loadConfig({ ALTER_AGENT_API_KEY: env.ALTER_AGENT_API_KEY, ALTER_GRANT_ID: grantId }), "google", SERVER_NAME);
    return { server: createGoogleDriveServer(caller), close: () => caller.close() };
  },
});
