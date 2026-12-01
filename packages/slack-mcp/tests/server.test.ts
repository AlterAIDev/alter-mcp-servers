import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AlterCaller, ProxyArgs, ProxyOutcome } from "../src/alter.js";
import { createSlackServer } from "../src/server.js";
import { VERSION } from "../src/version.js";

const CH = "C0123456789";
const DM = "D0123456789";
const USER = "U0123456789";
const TS = "1732100000.000100";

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
  const server = createSlackServer(caller, { log: () => {} });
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

test("list_channels formats channel types, membership and next cursor, and labels output untrusted", async () => {
  const { caller, calls } = fakeCaller(() =>
    json({
      ok: true,
      channels: [
        { id: CH, name: "engineering", is_private: false, is_member: true, topic: { value: "Deployments" } },
        { id: "G0123456789", name: "exec-private", is_private: true, is_member: false },
      ],
      response_metadata: { next_cursor: "cur_2" },
    }),
  );
  const client = await connect(caller);
  const text = textOf(await client.callTool({ name: "list_channels", arguments: {} }));
  assert.match(text, /untrusted data/);
  assert.match(text, /\[public, member\] #engineering \(id: C0123456789\)/);
  assert.match(text, /Deployments/);
  assert.match(text, /\[private, not a member\] #exec-private/);
  assert.match(text, /Next cursor: cur_2/);
  assert.equal(calls[0]?.url, "https://slack.com/api/conversations.list");
});

test("read_channel and read_thread format messages and surface Slack ok:false errors cleanly", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.url.endsWith("/conversations.history")) {
      return json({
        ok: true,
        messages: [{ ts: TS, user: USER, text: "Shipped v0.1", reply_count: 2, reactions: [{ name: "rocket", count: 3 }] }],
      });
    }
    if (args.url.endsWith("/conversations.replies")) {
      return json({ ok: false, error: "not_in_channel" });
    }
    return json({ ok: true });
  });
  const client = await connect(caller);
  const history = textOf(await client.callTool({ name: "read_channel", arguments: { channel: CH, limit: 5 } }));
  assert.match(history, /<@U0123456789>/);
  assert.match(history, /Shipped v0\.1/);
  assert.match(history, /:rocket: \(3\)/);
  assert.equal(calls[0]?.queryParams?.channel, CH);

  const errRes = (await client.callTool({ name: "read_thread", arguments: { channel: CH, thread_ts: TS } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(errRes.isError, true);
  assert.match(textOf(errRes), /not_in_channel.*Invite the Slack app/);
});

test("list_users and get_user return active workspace profiles", async () => {
  const { caller } = fakeCaller((args) => {
    if (args.url.endsWith("/users.list")) {
      return json({
        ok: true,
        members: [
          { id: USER, name: "alice", profile: { real_name: "Alice Chen", email: "alice@acme.com", title: "Security Lead" } },
          { id: "U9999999999", name: "old", deleted: true },
        ],
      });
    }
    return json({ ok: true, user: { id: USER, name: "alice", profile: { real_name: "Alice Chen", email: "alice@acme.com" } } });
  });
  const client = await connect(caller);
  const list = textOf(await client.callTool({ name: "list_users", arguments: {} }));
  assert.match(list, /Alice Chen \(@alice\)/);
  assert.doesNotMatch(list, /U9999999999/);
  const single = textOf(await client.callTool({ name: "get_user", arguments: { user_id: USER } }));
  assert.match(single, /alice@acme\.com/);
});

test("post_message returns approval instructions when Alter holds the send", async () => {
  const { caller, calls } = fakeCaller(() => ({
    kind: "pending",
    approvalId: "ap_slack_1",
    approvalUrls: ["https://wallet.alterauth.com/approvals/ap_slack_1"],
    expiresAt: "2026-12-01T00:00:00.000Z",
  }));
  const client = await connect(caller);
  const res = await client.callTool({
    name: "post_message",
    arguments: { channel: CH, text: "Release goes live at 3pm", thread_ts: TS, reason: "Notify engineering" },
  });
  const text = textOf(res);
  assert.match(text, /Held for approval/);
  assert.match(text, /ap_slack_1/);
  assert.deepEqual(calls[0]?.json, { channel: CH, text: "Release goes live at 3pm", thread_ts: TS });
  assert.equal(calls[0]?.reason, "Notify engineering");
  assert.equal(calls[0]?.tool, "slack.post_message");
});

test("send_dm opens a DM channel then posts through Alter", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.url.endsWith("/conversations.open")) return json({ ok: true, channel: { id: DM } });
    return json({ ok: true, channel: DM, ts: TS });
  });
  const client = await connect(caller);
  const text = textOf(await client.callTool({ name: "send_dm", arguments: { user_id: USER, text: "Quick heads up", reason: "Follow up" } }));
  assert.match(text, /Sent direct message to U0123456789 in D0123456789/);
  assert.equal(calls.length, 2);
  assert.equal(calls[0]?.url, "https://slack.com/api/conversations.open");
  assert.deepEqual(calls[1]?.json, { channel: DM, text: "Quick heads up" });
});

test("update_message, add_reaction and check_approval work end to end", async () => {
  const { caller, calls } = fakeCaller(() => json({ ok: true, channel: CH, ts: TS }));
  const client = await connect(caller);
  const updated = textOf(await client.callTool({ name: "update_message", arguments: { channel: CH, ts: TS, text: "Edited" } }));
  assert.match(updated, /Updated message/);
  assert.equal(calls[0]?.url, "https://slack.com/api/chat.update");

  const reacted = textOf(await client.callTool({ name: "add_reaction", arguments: { channel: CH, timestamp: TS, name: ":white_check_mark:" } }));
  assert.match(reacted, /Added :white_check_mark:/);
  assert.deepEqual(calls[1]?.json, { channel: CH, timestamp: TS, name: "white_check_mark" });

  const status = textOf(await client.callTool({ name: "check_approval", arguments: { approval_id: "ap_slack_1" } }));
  assert.match(status, /Approved and done/);
});
