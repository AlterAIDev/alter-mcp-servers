import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import type { AlterCaller, ProxyArgs, ProxyOutcome } from "../src/alter.js";
import { createGoogleDriveServer } from "../src/server.js";
import { VERSION } from "../src/version.js";

const FILE_ID = "1aBcDeFgHiJkLmNoPqRsTuVwXyZ";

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
  const server = createGoogleDriveServer(caller, { log: () => {} });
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

test("search_files builds safe Drive queries and labels output untrusted", async () => {
  const { caller, calls } = fakeCaller(() =>
    json({
      files: [{ id: FILE_ID, name: "Q4 Board Deck", mimeType: "application/vnd.google-apps.document", webViewLink: "https://docs.google.com/d/1" }],
    }),
  );
  const client = await connect(caller);
  const text = textOf(await client.callTool({ name: "search_files", arguments: { query: "Bob's Q4" } }));
  assert.match(text, /untrusted data/);
  assert.match(text, /Q4 Board Deck/);
  assert.match(String(calls[0]?.queryParams?.q), /Bob\\'s Q4/);
});

test("read_file exports Google Docs and rejects binary files cleanly", async () => {
  const { caller, calls } = fakeCaller((args) => {
    if (args.url.endsWith("/export")) return { kind: "result", status: 200, headers: {}, body: "Board metrics summary" };
    if (args.pathParams?.fileId === "binary_pdf_123") return json({ id: "binary_pdf_123", name: "scan.pdf", mimeType: "application/pdf" });
    return json({ id: FILE_ID, name: "Q4 Plan", mimeType: "application/vnd.google-apps.document", webViewLink: "https://docs.google.com/d/1" });
  });
  const client = await connect(caller);
  const doc = textOf(await client.callTool({ name: "read_file", arguments: { file_id: FILE_ID } }));
  assert.match(doc, /# Q4 Plan/);
  assert.match(doc, /Board metrics summary/);
  assert.equal(calls[1]?.queryParams?.mimeType, "text/plain");

  const pdf = (await client.callTool({ name: "read_file", arguments: { file_id: "binary_pdf_123" } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(pdf.isError, true);
  assert.match(textOf(pdf), /Cannot read binary file/);
});

test("create_file uploads multipart content as a Google Doc", async () => {
  const { caller, calls } = fakeCaller(() =>
    json({ id: FILE_ID, name: "Design Spec", mimeType: "application/vnd.google-apps.document", webViewLink: "https://docs.google.com/d/new" }),
  );
  const client = await connect(caller);
  const text = textOf(await client.callTool({ name: "create_file", arguments: { name: "Design Spec", content: "# Overview\nZero tokens." } }));
  assert.match(text, /Created:\nDesign Spec/);
  assert.equal(calls[0]?.url, "https://www.googleapis.com/upload/drive/v3/files");
  assert.match(calls[0]?.headers?.["Content-Type"] ?? "", /multipart\/related/);
  const uploaded = new TextDecoder().decode(calls[0]?.body);
  assert.match(uploaded, /application\/vnd\.google-apps\.document/);
  assert.match(uploaded, /Zero tokens\./);
});

test("share_file holds for approval and validates required grantee fields", async () => {
  const { caller, calls } = fakeCaller(() => ({
    kind: "pending",
    approvalId: "ap_drive_1",
    approvalUrls: ["https://wallet.alterauth.com/approvals/ap_drive_1"],
    expiresAt: "2026-12-01T00:00:00.000Z",
  }));
  const client = await connect(caller);
  const bad = (await client.callTool({ name: "share_file", arguments: { file_id: FILE_ID, type: "user", role: "reader" } })) as { isError?: boolean; content: { text: string }[] };
  assert.equal(bad.isError, true);
  assert.match(textOf(bad), /email_address is required/);

  const held = textOf(
    await client.callTool({
      name: "share_file",
      arguments: { file_id: FILE_ID, type: "user", role: "reader", email_address: "partner@external.com", reason: "Share design doc" },
    }),
  );
  assert.match(held, /Held for approval/);
  assert.match(held, /ap_drive_1/);
  assert.deepEqual(calls[0]?.json, { type: "user", role: "reader", emailAddress: "partner@external.com" });
});
