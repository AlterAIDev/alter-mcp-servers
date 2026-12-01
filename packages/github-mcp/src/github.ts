// Pure helpers for GitHub REST API v3: path encoding, base64 decode, formatting.
export const GITHUB_API = "https://api.github.com";
export const GITHUB_HEADERS: Record<string, string> = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
};
export const GITHUB_NAME = /^[A-Za-z0-9._-]{1,100}$/;
export const MAX_OUTPUT_CHARS = 30_000;

export interface GitHubRepo {
  full_name?: string;
  private?: boolean;
  description?: string | null;
  default_branch?: string;
  html_url?: string;
  updated_at?: string;
}

export interface GitHubIssue {
  number?: number;
  title?: string;
  state?: string;
  body?: string | null;
  html_url?: string;
  user?: { login?: string };
  labels?: ({ name?: string } | string)[];
  assignees?: { login?: string }[];
  pull_request?: unknown;
  updated_at?: string;
}

export interface GitHubPullRequest {
  number?: number;
  title?: string;
  state?: string;
  draft?: boolean;
  merged?: boolean;
  body?: string | null;
  html_url?: string;
  user?: { login?: string };
  head?: { ref?: string; sha?: string };
  base?: { ref?: string };
  additions?: number;
  deletions?: number;
  changed_files?: number;
  updated_at?: string;
}

export interface GitHubContent {
  type?: string;
  name?: string;
  path?: string;
  size?: number;
  encoding?: string;
  content?: string;
  html_url?: string;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n… (cut at ${max} characters)`;
}

export function encodeRepoPath(rawPath: string): string {
  const cleaned = rawPath.replace(/^\/+|\/+$/g, "");
  const segments = cleaned.split("/").filter(Boolean);
  if (segments.some((s) => s === "." || s === "..")) {
    throw new Error("Path must not contain '.' or '..' segments.");
  }
  return segments.map((s) => encodeURIComponent(s)).join("/");
}

export function decodeBase64Utf8(encoded: string): string {
  const compact = encoded.replace(/\s+/g, "");
  const bytes = Uint8Array.from(atob(compact), (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export function formatRepo(repo: GitHubRepo): string {
  const vis = repo.private ? "private" : "public";
  const lines = [`[${vis}] ${repo.full_name ?? "unknown"} (default: ${repo.default_branch ?? "main"})`];
  if (repo.description) lines.push(`  ${truncate(repo.description, 200)}`);
  if (repo.html_url) lines.push(`  ${repo.html_url}`);
  return lines.join("\n");
}

export function formatIssue(issue: GitHubIssue, verbose = false): string {
  const kind = issue.pull_request ? "PR" : "Issue";
  const labels = (issue.labels ?? []).map((l) => (typeof l === "string" ? l : l.name)).filter(Boolean);
  const lines = [`[${kind} #${issue.number ?? "?"} · ${issue.state ?? "unknown"}] ${issue.title ?? "(untitled)"}`];
  const meta = [
    issue.user?.login ? `by @${issue.user.login}` : undefined,
    labels.length ? `labels: ${labels.join(", ")}` : undefined,
    issue.assignees?.length ? `assignees: ${issue.assignees.map((a) => `@${a.login}`).join(", ")}` : undefined,
  ].filter(Boolean);
  if (meta.length) lines.push(meta.join(" · "));
  if (issue.html_url) lines.push(issue.html_url);
  if (verbose && issue.body?.trim()) lines.push(`\n${truncate(issue.body.trim(), 8000)}`);
  return lines.join("\n");
}

export function formatPullRequest(pr: GitHubPullRequest, verbose = false): string {
  const state = pr.merged ? "merged" : pr.draft ? "draft" : pr.state ?? "unknown";
  const lines = [`[PR #${pr.number ?? "?"} · ${state}] ${pr.title ?? "(untitled)"}`];
  const meta = [
    pr.user?.login ? `by @${pr.user.login}` : undefined,
    pr.head?.ref && pr.base?.ref ? `${pr.head.ref} → ${pr.base.ref}` : undefined,
    pr.changed_files !== undefined ? `${pr.changed_files} files (+${pr.additions ?? 0}/-${pr.deletions ?? 0})` : undefined,
  ].filter(Boolean);
  if (meta.length) lines.push(meta.join(" · "));
  if (pr.html_url) lines.push(pr.html_url);
  if (verbose && pr.body?.trim()) lines.push(`\n${truncate(pr.body.trim(), 8000)}`);
  return lines.join("\n");
}

export function errorDetail(body: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: string; errors?: { message?: string }[] };
    const extra = parsed.errors?.map((e) => e.message).filter(Boolean).join("; ");
    return [parsed.message, extra].filter(Boolean).join(" — ");
  } catch {
    return "";
  }
}
