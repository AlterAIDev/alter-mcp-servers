import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AlterCaller, ProxyArgs, ProxyOutcome } from "../src/alter.js";
import { createHubSpotServer } from "../src/server.js";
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
  const server = createHubSpotServer(caller, { log: () => {} });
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

test("search_records routes deals to v3 and tickets to 2026-09 catalog endpoints", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.url.includes("tickets")) {
      return json({ total: 1, results: [{ id: "901", properties: { subject: "SSO setup", hs_ticket_priority: "HIGH" } }] });
    }
    return json({ total: 1, results: [{ id: "101", properties: { dealname: "Acme Enterprise", amount: "50000", dealstage: "contractsent" } }] });
  });
  const client = await connect(caller);

  const deals = textOf(await client.callTool({ name: "search_records", arguments: { object_type: "deals", query: "Acme" } }));
  assert.match(deals, /untrusted data/);
  assert.match(deals, /\[deal\] Acme Enterprise \(id: 101\)/);
  assert.equal(calls[0]?.url, "https://api.hubapi.com/crm/v3/objects/deals/search");

  const tickets = textOf(await client.callTool({ name: "search_records", arguments: { object_type: "tickets", query: "SSO" } }));
  assert.match(tickets, /\[ticket\] SSO setup \(id: 901\)/);
  assert.equal(calls[1]?.url, "https://api.hubapi.com/crm/objects/2026-09/tickets/search");
});

test("create_contact and update_deal return approval holds and reject empty updates", async () => {
  const { caller, calls } = fakeCaller(() => ({
    kind: "pending",
    approvalId: "ap_hs_1",
    approvalUrls: ["https://wallet.alterauth.com/approvals/ap_hs_1"],
    expiresAt: "2026-12-01T00:00:00.000Z",
  }));
  const client = await connect(caller);

  const empty = (await client.callTool({ name: "update_deal", arguments: { deal_id: "101" } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(empty.isError, true);
  assert.match(textOf(empty), /at least one property/);

  const created = textOf(
    await client.callTool({
      name: "create_contact",
      arguments: { email: "buyer@acme.com", firstname: "Jordan", company: "Acme", reason: "Inbound demo request" },
    }),
  );
  assert.match(created, /Held for approval/);
  assert.match(created, /ap_hs_1/);
  assert.deepEqual(calls[0]?.json, { properties: { email: "buyer@acme.com", firstname: "Jordan", company: "Acme" } });

  const updated = textOf(await client.callTool({ name: "update_deal", arguments: { deal_id: "101", dealstage: "closedwon", amount: "75000" } }));
  assert.match(updated, /Held for approval/);
  assert.equal(calls[1]?.method, "PATCH");
  assert.equal(calls[1]?.pathParams?.id, "101");
});
