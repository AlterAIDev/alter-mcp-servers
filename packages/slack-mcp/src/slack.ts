// Pure helpers for Slack's Web API: validation, error messages and formatting.
export const SLACK_API = "https://slack.com/api";
export const SLACK_CHANNEL_ID = /^[CGD][A-Z0-9]{7,20}$/;
export const SLACK_USER_ID = /^[UW][A-Z0-9]{7,20}$/;
export const SLACK_TS = /^\d{1,16}\.\d{1,10}$/;
export const MAX_TEXT_CHARS = 4000;
export const MAX_OUTPUT_CHARS = 24_000;

export interface SlackEnvelope {
  ok?: boolean;
  error?: string;
  needed?: string;
  provided?: string;
  response_metadata?: { next_cursor?: string };
}

export interface SlackChannel {
  id?: string;
  name?: string;
  is_private?: boolean;
  is_im?: boolean;
  is_mpim?: boolean;
  is_archived?: boolean;
  is_member?: boolean;
  num_members?: number;
  topic?: { value?: string };
  purpose?: { value?: string };
  user?: string;
}

export interface SlackMessage {
  ts?: string;
  thread_ts?: string;
  user?: string;
  bot_id?: string;
  username?: string;
  text?: string;
  reply_count?: number;
  reactions?: { name?: string; count?: number }[];
  files?: { name?: string; mimetype?: string }[];
}

export interface SlackUser {
  id?: string;
  name?: string;
  real_name?: string;
  deleted?: boolean;
  is_bot?: boolean;
  profile?: {
    display_name?: string;
    real_name?: string;
    email?: string;
    title?: string;
  };
}

export function normalizeEmoji(name: string): string {
  return name.trim().replace(/^:+|:+$/g, "");
}

export function truncate(text: string, max: number): { text: string; cut: boolean } {
  if (text.length <= max) return { text, cut: false };
  return { text: `${text.slice(0, max)}\n… (cut at ${max} characters)`, cut: true };
}

export function formatSlackError(error: string, what: string, needed?: string): string {
  const hint =
    error === "not_in_channel"
      ? " Invite the Slack app to this channel first."
      : error === "channel_not_found"
        ? " Check the channel id, or invite the Slack app if it is a private channel."
        : error === "missing_scope" && needed
          ? ` Missing Slack scope: ${needed}.`
          : error === "already_reacted"
            ? " That emoji reaction is already on the message."
            : "";
  return `Slack refused to ${what} (${error}).${hint}`;
}

export function formatChannel(ch: SlackChannel): string {
  const kind = ch.is_im ? "dm" : ch.is_mpim ? "group-dm" : ch.is_private ? "private" : "public";
  const label = ch.name ? `#${ch.name}` : ch.user ? `DM with ${ch.user}` : "(unnamed)";
  const flags = [kind, ch.is_member ? "member" : "not a member", ...(ch.is_archived ? ["archived"] : [])];
  const lines = [`[${flags.join(", ")}] ${label} (id: ${ch.id ?? "unknown"})`];
  const summary = ch.topic?.value?.trim() || ch.purpose?.value?.trim();
  if (summary) lines.push(`  ${truncate(summary, 200).text}`);
  return lines.join("\n");
}

export function formatTimestamp(ts?: string): string {
  if (!ts) return "unknown time";
  const seconds = Number(ts.split(".")[0]);
  if (!Number.isFinite(seconds) || seconds <= 0) return ts;
  return new Date(seconds * 1000).toISOString();
}

export function formatMessage(msg: SlackMessage): string {
  const who = msg.user ? `<@${msg.user}>` : msg.username || msg.bot_id || "unknown";
  const meta = [`ts: ${msg.ts ?? "unknown"}`, formatTimestamp(msg.ts)];
  if (msg.thread_ts && msg.thread_ts !== msg.ts) meta.push(`thread: ${msg.thread_ts}`);
  if (msg.reply_count && msg.reply_count > 0) meta.push(`${msg.reply_count} replies`);
  const parts = [`${who} (${meta.join(" · ")})`, (msg.text ?? "").trim() || "(no text)"];
  if (msg.files && msg.files.length > 0) {
    parts.push(`Files: ${msg.files.map((f) => f.name ?? f.mimetype ?? "file").join(", ")}`);
  }
  if (msg.reactions && msg.reactions.length > 0) {
    parts.push(`Reactions: ${msg.reactions.map((r) => `:${r.name}: (${r.count ?? 1})`).join(", ")}`);
  }
  return parts.join("\n");
}

export function formatUser(user: SlackUser): string {
  const display = user.profile?.display_name?.trim();
  const real = user.profile?.real_name?.trim() || user.real_name?.trim();
  const handle = user.name ? `@${user.name}` : "";
  const title = user.profile?.title?.trim();
  const email = user.profile?.email?.trim();
  const header = [real || display || handle || "unknown", handle && real ? `(${handle})` : ""].filter(Boolean).join(" ");
  const details = [`id: ${user.id ?? "unknown"}`];
  if (display && display !== real) details.push(`display: ${display}`);
  if (email) details.push(`email: ${email}`);
  if (title) details.push(`title: ${title}`);
  if (user.is_bot) details.push("bot");
  if (user.deleted) details.push("deactivated");
  return `${header} — ${details.join(" · ")}`;
}
