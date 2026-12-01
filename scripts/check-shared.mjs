// Every MCP server carries identical copies of the shared files so each
// package publishes on its own with no internal dependency:
// - src/alter.ts: the Alter client, approval handling and error messages
// - src/hosted.ts: remote hosting on Cloudflare, signing people in through Alter
// - src/media.ts: reading images, video and files to attach (only the servers that attach media)
// - tests/hosted.test.ts: remote hosting, sign-in and two-user isolation tests
// - tests/tool-rules.test.ts: the rules every server's tools follow (names,
//   titles, descriptions, the four hints, check_approval, package.json, server.json, the README)
// Servers are found by folder name (packages/*-mcp), so a new server is checked
// from its first run. This check keeps the copies from drifting or going missing.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../packages/", import.meta.url).pathname;
const servers = readdirSync(root).filter((name) => name.endsWith("-mcp"));
const SHARED = {
  "src/alter.ts": servers,
  "src/hosted.ts": servers,
  "src/media.ts": ["gmail-mcp", "linkedin-mcp", "x-mcp"],
  "tests/hosted.test.ts": servers,
  "tests/tool-rules.test.ts": servers,
};

let failed = false;
for (const [file, owners] of Object.entries(SHARED)) {
  const missing = owners.filter((name) => !existsSync(join(root, name, file)));
  if (missing.length > 0) {
    failed = true;
    console.error(`${file} is missing from ${missing.map((name) => `packages/${name}`).join(", ")}. Copy it from another server.`);
    continue;
  }
  const copies = owners.map((name) => ({
    name,
    text: readFileSync(join(root, name, file), "utf8"),
  }));
  const [first, ...rest] = copies;
  const drifted = rest.filter((copy) => copy.text !== first.text);
  if (drifted.length > 0) {
    failed = true;
    console.error(
      `${file} differs from packages/${first.name}/${file} in: ${drifted
        .map((copy) => `packages/${copy.name}`)
        .join(", ")}. Keep every copy identical.`,
    );
  } else {
    console.log(`${file} identical across ${copies.length} servers`);
  }
}
if (failed) process.exit(1);
