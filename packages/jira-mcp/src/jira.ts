// Pure helpers for Jira Cloud REST API v3: Atlassian Document Format (ADF), formatting and errors.
export const ATLASSIAN_API = "https://api.atlassian.com";
export const JIRA_CLOUD_ID = /^[A-Za-z0-9-]{8,64}$/;
export const JIRA_ISSUE_KEY = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const MAX_OUTPUT_CHARS = 30_000;

export interface AccessibleSite {
  id: string;
  name?: string;
  url?: string;
  scopes?: string[];
}

export interface JiraProject {
  id?: string;
  key?: string;
  name?: string;
  projectTypeKey?: string;
}

export interface JiraIssue {
  id?: string;
  key?: string;
  fields?: {
    summary?: string;
    description?: unknown;
    status?: { name?: string };
    priority?: { name?: string };
    issuetype?: { name?: string };
    assignee?: { displayName?: string; accountId?: string } | null;
    reporter?: { displayName?: string } | null;
    labels?: string[];
    comment?: { comments?: { author?: { displayName?: string }; created?: string; body?: unknown }[] };
  };
}

export interface JiraTransition {
  id: string;
  name: string;
  to?: { name?: string };
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n… (cut at ${max} characters)`;
}

/** Converts plain text paragraphs into Atlassian Document Format (ADF v1). */
export function textToAdf(text: string): Record<string, unknown> {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  const content = (blocks.length ? blocks : [text]).map((block) => ({
    type: "paragraph",
    content: [{ type: "text", text: block }],
  }));
  return { type: "doc", version: 1, content };
}

/** Extracts readable plain text from an Atlassian Document Format node or plain string. */
export function adfToText(node: unknown): string {
  if (typeof node === "string") return node;
  if (!node || typeof node !== "object") return "";
  const rec = node as { type?: string; text?: string; content?: unknown[] };
  if (rec.type === "text" && typeof rec.text === "string") return rec.text;
  if (rec.type === "hardBreak") return "\n";
  if (!Array.isArray(rec.content)) return "";
  const joined = rec.content.map(adfToText).filter(Boolean);
  if (rec.type === "doc" || rec.type === "bulletList" || rec.type === "orderedList") return joined.join("\n\n");
  if (rec.type === "listItem") return `- ${joined.join(" ")}`;
  return joined.join("");
}

export function formatSite(site: AccessibleSite): string {
  return `${site.name ?? "(unnamed)"} — cloud_id: ${site.id}${site.url ? ` (${site.url})` : ""}`;
}

export function formatProject(project: JiraProject): string {
  return `${project.key ?? "?"} — ${project.name ?? "(untitled)"} (id: ${project.id ?? "unknown"}${project.projectTypeKey ? ` · ${project.projectTypeKey}` : ""})`;
}

export function formatIssue(issue: JiraIssue, verbose = false): string {
  const f = issue.fields ?? {};
  const lines = [`[${issue.key ?? issue.id ?? "?"} · ${f.status?.name ?? "Unknown"}] ${f.summary ?? "(no summary)"}`];
  const meta = [
    f.issuetype?.name ? `type: ${f.issuetype.name}` : undefined,
    f.priority?.name ? `priority: ${f.priority.name}` : undefined,
    f.assignee?.displayName ? `assignee: ${f.assignee.displayName}` : "unassigned",
    f.labels?.length ? `labels: ${f.labels.join(", ")}` : undefined,
  ].filter(Boolean);
  if (meta.length) lines.push(meta.join(" · "));
  if (verbose && f.description) {
    const desc = adfToText(f.description).trim();
    if (desc) lines.push(`\n${truncate(desc, 8000)}`);
  }
  const comments = verbose ? (f.comment?.comments ?? []) : [];
  if (comments.length > 0) {
    lines.push(
      `\nComments (${comments.length}):\n${comments
        .slice(-15)
        .map((c) => `- ${c.author?.displayName ?? "Unknown"} (${c.created ?? ""}): ${truncate(adfToText(c.body).trim(), 1000)}`)
        .join("\n")}`,
    );
  }
  return lines.join("\n");
}

export function errorDetail(body: string): string {
  try {
    const parsed = JSON.parse(body) as { errorMessages?: string[]; errors?: Record<string, string>; message?: string };
    const msgs = [...(parsed.errorMessages ?? []), ...Object.entries(parsed.errors ?? {}).map(([k, v]) => `${k}: ${v}`)];
    if (msgs.length) return msgs.join("; ");
    return parsed.message ?? "";
  } catch {
    return "";
  }
}
