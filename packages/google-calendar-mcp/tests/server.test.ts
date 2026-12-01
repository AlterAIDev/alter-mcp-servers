import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AlterCaller, ProxyArgs, ProxyOutcome } from "../src/alter.js";
import { createGoogleCalendarServer } from "../src/server.js";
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
  const server = createGoogleCalendarServer(caller, { log: () => {} });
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

test("list_calendars and list_events format entries and label output untrusted", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.url.endsWith("/calendarList")) {
      return json({ items: [{ id: "alice@acme.com", summary: "Alice", primary: true, accessRole: "owner", timeZone: "America/New_York" }] });
    }
    return json({
      items: [
        {
          id: "evt_1",
          summary: "Security Review",
          start: { dateTime: "2026-12-01T15:00:00Z" },
          end: { dateTime: "2026-12-01T15:30:00Z" },
          attendees: [{ email: "alice@acme.com", responseStatus: "accepted", self: true }],
        },
      ],
    });
  });
  const client = await connect(caller);
  const cals = textOf(await client.callTool({ name: "list_calendars", arguments: {} }));
  assert.match(cals, /Alice \(id: alice@acme\.com\) \[primary · owner · America\/New_York\]/);

  const events = textOf(await client.callTool({ name: "list_events", arguments: { query: "Security" } }));
  assert.match(events, /untrusted data/);
  assert.match(events, /Security Review \(id: evt_1\)/);
  assert.equal(calls[1]?.pathParams?.calendarId, "primary");
  assert.equal(calls[1]?.queryParams?.q, "Security");
});

test("check_free_busy sends POST /freeBusy and formats busy windows", async () => {
  const { caller, calls } = fakeCaller(() =>
    json({
      calendars: {
        primary: { busy: [{ start: "2026-12-01T15:00:00Z", end: "2026-12-01T16:00:00Z" }] },
        "bob@acme.com": { busy: [] },
      },
    }),
  );
  const client = await connect(caller);
  const text = textOf(
    await client.callTool({
      name: "check_free_busy",
      arguments: { time_min: "2026-12-01T14:00:00Z", time_max: "2026-12-01T18:00:00Z", calendar_ids: ["primary", "bob@acme.com"] },
    }),
  );
  assert.match(text, /busy 2026-12-01T15:00:00Z → 2026-12-01T16:00:00Z/);
  assert.match(text, /bob@acme\.com: free for the entire window/);
  assert.equal(calls[0]?.method, "POST");
  assert.equal(calls[0]?.url, "https://www.googleapis.com/calendar/v3/freeBusy");
});

test("create_event returns approval instructions when Alter holds the invite", async () => {
  const { caller, calls } = fakeCaller(() => ({
    kind: "pending",
    approvalId: "ap_cal_1",
    approvalUrls: ["https://wallet.alterauth.com/approvals/ap_cal_1"],
    expiresAt: "2026-12-01T00:00:00.000Z",
  }));
  const client = await connect(caller);
  const text = textOf(
    await client.callTool({
      name: "create_event",
      arguments: {
        summary: "Customer Architecture Review",
        start: "2026-12-02T16:00:00Z",
        end: "2026-12-02T16:30:00Z",
        attendees: ["cto@customer.com"],
        reason: "Requested via email",
      },
    }),
  );
  assert.match(text, /Held for approval/);
  assert.match(text, /ap_cal_1/);
  assert.deepEqual(calls[0]?.json, {
    summary: "Customer Architecture Review",
    start: { dateTime: "2026-12-02T16:00:00Z" },
    end: { dateTime: "2026-12-02T16:30:00Z" },
    attendees: [{ email: "cto@customer.com" }],
  });
  assert.equal(calls[0]?.queryParams?.sendUpdates, "all");
});

test("respond_to_event updates only self attendee status and update_event rejects empty patches", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.method === "GET") {
      return json({
        id: "evt_1",
        summary: "Standup",
        attendees: [
          { email: "bob@acme.com", responseStatus: "accepted" },
          { email: "alice@acme.com", responseStatus: "needsAction", self: true },
        ],
      });
    }
    return json({ id: "evt_1", summary: "Standup" });
  });
  const client = await connect(caller);
  const rsvp = textOf(await client.callTool({ name: "respond_to_event", arguments: { event_id: "evt_1", response: "accepted" } }));
  assert.match(rsvp, /Responded "accepted" to Standup/);
  const sent = calls[1]?.json as { attendees: { email: string; responseStatus: string }[] };
  assert.equal(sent.attendees[1]?.responseStatus, "accepted");
  assert.equal(sent.attendees[0]?.responseStatus, "accepted");

  const empty = (await client.callTool({ name: "update_event", arguments: { event_id: "evt_1" } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(empty.isError, true);
  assert.match(textOf(empty), /at least one field/);
});
