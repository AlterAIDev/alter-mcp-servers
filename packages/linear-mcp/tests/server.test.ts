import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AlterCaller, ProxyArgs, ProxyOutcome } from "../src/alter.js";
import { createLinearServer } from "../src/server.js";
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
  const server = createLinearServer(caller, { log: () => {} });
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

test("GraphQL requests send only operationName, query and variables for Alter inspection", async () => {
  const { caller, calls } = fakeCaller((args) => {
    const body = args.json as { operationName: string };
    if (body.operationName === "ListTeams") {
      return json({ data: { teams: { nodes: [{ id: "t1", key: "ENG", name: "Engineering", states: { nodes: [{ id: "s1", name: "In Progress" }] } }] } } });
    }
    return json({
      data: {
        searchIssues: {
          nodes: [{ id: "i1", identifier: "ENG-42", title: "Audit token vault", priorityLabel: "High", state: { name: "In Progress" }, team: { key: "ENG" } }],
        },
      },
    });
  });
  const client = await connect(caller);
  const teams = textOf(await client.callTool({ name: "list_teams", arguments: {} }));
  assert.match(teams, /ENG — Engineering/);
  assert.deepEqual(Object.keys(calls[0]?.json as Record<string, unknown>).sort(), ["operationName", "query", "variables"]);

  const issues = textOf(await client.callTool({ name: "search_issues", arguments: { query: "vault" } }));
  assert.match(issues, /ENG-42 · In Progress.*Audit token vault/);
});

test("create_issue and add_comment return approval holds when Alter holds the mutation", async () => {
  const { caller, calls } = fakeCaller(() => ({
    kind: "pending",
    approvalId: "ap_lin_1",
    approvalUrls: ["https://wallet.alterauth.com/approvals/ap_lin_1"],
    expiresAt: "2026-12-01T00:00:00.000Z",
  }));
  const client = await connect(caller);
  const created = textOf(
    await client.callTool({
      name: "create_issue",
      arguments: { team_id: "t1", title: "Rotate staging secrets", priority: 2, reason: "Quarterly rotation" },
    }),
  );
  assert.match(created, /Held for approval/);
  assert.match(created, /ap_lin_1/);
  assert.equal((calls[0]?.json as { operationName: string }).operationName, "CreateIssue");

  const commented = textOf(await client.callTool({ name: "add_comment", arguments: { issue_id: "ENG-42", body: "Verified in staging" } }));
  assert.match(commented, /Held for approval/);
  assert.equal((calls[1]?.json as { operationName: string }).operationName, "CreateComment");
});

test("update_issue rejects empty input and surfaces GraphQL errors cleanly", async () => {
  const { caller } = fakeCaller(() => json({ errors: [{ message: "Entity not found" }] }));
  const client = await connect(caller);
  const empty = (await client.callTool({ name: "update_issue", arguments: { issue_id: "ENG-42" } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(empty.isError, true);
  assert.match(textOf(empty), /at least one field/);

  const missing = (await client.callTool({ name: "get_issue", arguments: { issue_id: "ENG-999" } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(missing.isError, true);
  assert.match(textOf(missing), /Entity not found/);
});
