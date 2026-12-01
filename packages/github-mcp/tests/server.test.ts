import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AlterCaller, ProxyArgs, ProxyOutcome } from "../src/alter.js";
import { createGitHubServer } from "../src/server.js";
import { VERSION } from "../src/version.js";

const json = (body: unknown, status = 200): ProxyOutcome => ({ kind: "result", status, headers: {}, body: JSON.stringify(body) });

function fakeCaller(respond: (args: ProxyArgs) => ProxyOutcome) {
  const calls: ProxyArgs[] = [];
  const caller: AlterCaller = {
    async proxy(args) {
      calls.push(args);
      return respond(args);
    },
    async approvalStatus() {
      return { status: "executed", decidedAt: "2026-11-30T00:00:00.000Z", executedAt: "2026-11-30T00:00:02.000Z", decisionReason: null, executionError: null };
    },
  };
  return { caller, calls };
}

async function connect(caller: AlterCaller) {
  const server = createGitHubServer(caller, { log: () => {} });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
}

const textOf = (result: unknown) => (result as { content: { text: string }[] }).content.map((p) => p.text).join("\n");

test("version matches package.json", () => {
  const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
  assert.equal(VERSION, pkg.version);
});

test("list_repos, search_issues and get_file_contents send GitHub headers and decode base64", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.url.endsWith("/user/repos")) {
      return json([{ full_name: "acme/security", private: true, default_branch: "main", html_url: "https://github.com/acme/security" }]);
    }
    if (args.url.endsWith("/search/issues")) {
      return json({ total_count: 1, items: [{ number: 42, title: "Rotate deploy keys", state: "open", user: { login: "alice" } }] });
    }
    return json({ type: "file", path: "src/index.ts", encoding: "base64", content: Buffer.from("export const ok = true;\n").toString("base64") });
  });
  const client = await connect(caller);

  const repos = textOf(await client.callTool({ name: "list_repos", arguments: {} }));
  assert.match(repos, /\[private\] acme\/security/);
  assert.equal(calls[0]?.headers?.Accept, "application/vnd.github+json");

  const issues = textOf(await client.callTool({ name: "search_issues", arguments: { query: "repo:acme/security is:open" } }));
  assert.match(issues, /#42 · open.*Rotate deploy keys/);

  const file = textOf(await client.callTool({ name: "get_file_contents", arguments: { owner: "acme", repo: "security", path: "src/index.ts" } }));
  assert.match(file, /export const ok = true;/);
  assert.equal(calls[2]?.url, "https://api.github.com/repos/{owner}/{repo}/contents/src/index.ts");
});

test("get_file_contents blocks path traversal and 404 explains private repo isolation", async () => {
  const { caller } = fakeCaller(() => json({ message: "Not Found" }, 404));
  const client = await connect(caller);
  const bad = (await client.callTool({ name: "get_file_contents", arguments: { owner: "acme", repo: "security", path: "../secret" } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(bad.isError, true);
  assert.match(textOf(bad), /must not contain/);

  const missing = (await client.callTool({ name: "get_issue", arguments: { owner: "acme", repo: "security", issue_number: 1 } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(missing.isError, true);
  assert.match(textOf(missing), /private repositories the signed-in user cannot access/);
});

test("merge_pull_request and comment_on_issue return approval holds cleanly", async () => {
  const { caller, calls } = fakeCaller(() => ({
    kind: "pending",
    approvalId: "ap_gh_1",
    approvalUrls: ["https://wallet.alterauth.com/approvals/ap_gh_1"],
    expiresAt: "2026-12-01T00:00:00.000Z",
  }));
  const client = await connect(caller);
  const merge = textOf(
    await client.callTool({
      name: "merge_pull_request",
      arguments: { owner: "acme", repo: "app", pull_number: 12, merge_method: "squash", reason: "CI green" },
    }),
  );
  assert.match(merge, /Held for approval/);
  assert.match(merge, /ap_gh_1/);
  assert.equal(calls[0]?.method, "PUT");
  assert.deepEqual(calls[0]?.json, { merge_method: "squash" });

  const comment = textOf(
    await client.callTool({
      name: "comment_on_issue",
      arguments: { owner: "acme", repo: "app", issue_number: 12, body: "LGTM" },
    }),
  );
  assert.match(comment, /Held for approval/);
  assert.equal(calls[1]?.tool, "github.comment_on_issue");
});
