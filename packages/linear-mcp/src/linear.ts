// Pure helpers for Linear's GraphQL API: formatting and error handling.
export const LINEAR_API = "https://api.linear.app/graphql";
export const MAX_OUTPUT_CHARS = 30_000;

export interface LinearGraphQLResponse<T> {
  data?: T;
  errors?: { message?: string }[];
}

export interface LinearTeam {
  id: string;
  key: string;
  name: string;
  states?: { nodes?: { id: string; name: string; type?: string }[] };
}

export interface LinearIssue {
  id: string;
  identifier: string;
  title: string;
  description?: string | null;
  priority?: number;
  priorityLabel?: string;
  url?: string;
  state?: { id?: string; name?: string } | null;
  team?: { id?: string; key?: string; name?: string } | null;
  assignee?: { id?: string; name?: string; email?: string } | null;
  comments?: { nodes?: { id?: string; body?: string; createdAt?: string; user?: { name?: string } | null }[] };
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n… (cut at ${max} characters)`;
}

export function formatTeam(team: LinearTeam): string {
  const states = team.states?.nodes?.map((s) => `${s.name} (${s.id})`).join(", ");
  return `${team.key} — ${team.name} (id: ${team.id})${states ? `\n  States: ${states}` : ""}`;
}

export function formatIssue(issue: LinearIssue, verbose = false): string {
  const lines = [`[${issue.identifier} · ${issue.state?.name ?? "Unknown"}] ${issue.title} (id: ${issue.id})`];
  const meta = [
    issue.team?.key ? `team: ${issue.team.key}` : undefined,
    issue.priorityLabel ? `priority: ${issue.priorityLabel}` : undefined,
    issue.assignee?.name ? `assignee: ${issue.assignee.name}` : "unassigned",
  ].filter(Boolean);
  lines.push(meta.join(" · "));
  if (issue.url) lines.push(issue.url);
  if (verbose && issue.description?.trim()) {
    lines.push(`\n${truncate(issue.description.trim(), 8000)}`);
  }
  const comments = verbose ? (issue.comments?.nodes ?? []) : [];
  if (comments.length > 0) {
    lines.push(
      `\nComments (${comments.length}):\n${comments
        .map((c) => `- ${c.user?.name ?? "Unknown"} (${c.createdAt ?? ""}): ${truncate((c.body ?? "").trim(), 1000)}`)
        .join("\n")}`,
    );
  }
  return lines.join("\n");
}
