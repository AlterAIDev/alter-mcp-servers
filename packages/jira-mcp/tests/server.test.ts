import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AlterCaller, ProxyArgs, ProxyOutcome } from "../src/alter.js";
import { adfToText, textToAdf } from "../src/jira.js";
import { createJiraServer } from "../src/server.js";
import { VERSION } from "../src/version.js";

const CLOUD_ID = "11111111-2222-3333-4444-555555555555";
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
  const server = createJiraServer(caller, { log: () => {} });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
}

const textOf = (result: unknown) => (result as { content: { text: string }[] }).content.map((p) => p.text).join("\n");

test("version matches package.json and ADF round-trips plain text", () => {
  const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
  assert.equal(VERSION, pkg.version);
  assert.equal(adfToText(textToAdf("Line one\n\nLine two")), "Line one\n\nLine two");
});

test("search_issues auto-resolves a single Jira site and parses JQL results", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.url.endsWith("/accessible-resources")) return json([{ id: CLOUD_ID, name: "Acme", url: "https://acme.atlassian.net" }]);
    return json({
      issues: [
        {
          key: "SEC-10",
          fields: { summary: "Review OAuth scopes", status: { name: "In Progress" }, priority: { name: "High" }, assignee: { displayName: "Alice" } },
        },
      ],
    });
  });
  const client = await connect(caller);
  const text = textOf(await client.callTool({ name: "search_issues", arguments: { jql: "project = SEC" } }));
  assert.match(text, /untrusted data/);
  assert.match(text, /\[SEC-10 · In Progress\] Review OAuth scopes/);
  assert.equal(calls[1]?.pathParams?.cloudId, CLOUD_ID);
  assert.equal((calls[1]?.json as { jql: string }).jql, "project = SEC");
});

test("multiple accessible sites require explicit cloud_id", async () => {
  const { caller } = fakeCaller(() =>
    json([
      { id: CLOUD_ID, name: "Acme Prod" },
      { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", name: "Acme Sandbox" },
    ]),
  );
  const client = await connect(caller);
  const res = (await client.callTool({ name: "list_projects", arguments: {} })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(res.isError, true);
  assert.match(textOf(res), /More than one Jira site is accessible/);
});

test("create_issue and add_comment format ADF bodies and handle approval holds", async () => {
  const { caller, calls } = fakeCaller(() => ({
    kind: "pending",
    approvalId: "ap_jira_1",
    approvalUrls: ["https://wallet.alterauth.com/approvals/ap_jira_1"],
    expiresAt: "2026-12-01T00:00:00.000Z",
  }));
  const client = await connect(caller);
  const created = textOf(
    await client.callTool({
      name: "create_issue",
      arguments: { cloud_id: CLOUD_ID, project_key: "ENG", summary: "Fix SSO callback", description: "Details here", reason: "Customer report" },
    }),
  );
  assert.match(created, /Held for approval/);
  assert.match(created, /ap_jira_1/);
  const fields = (calls[0]?.json as { fields: { description: { type: string } } }).fields;
  assert.equal(fields.description.type, "doc");

  const comment = textOf(await client.callTool({ name: "add_comment", arguments: { cloud_id: CLOUD_ID, issue_key: "ENG-1", body: "Shipped fix" } }));
  assert.match(comment, /Held for approval/);
  assert.equal(calls[1]?.tool, "jira.add_comment");
});
