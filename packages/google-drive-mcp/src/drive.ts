// Pure helpers for Google Drive API v3: export MIME mapping, multipart upload, formatting.
export const DRIVE_API = "https://www.googleapis.com/drive/v3";
export const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
export const DRIVE_FILE_ID = /^[A-Za-z0-9_-]{5,128}$/;
export const MAX_READ_CHARS = 30_000;
export const MAX_WRITE_CHARS = 100_000;

export const GOOGLE_EXPORT_MIME: Record<string, string> = {
  "application/vnd.google-apps.document": "text/plain",
  "application/vnd.google-apps.spreadsheet": "text/csv",
  "application/vnd.google-apps.presentation": "text/plain",
};

export interface DriveFile {
  id?: string;
  name?: string;
  mimeType?: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  owners?: { displayName?: string; emailAddress?: string }[];
  parents?: string[];
  shared?: boolean;
}

export interface DrivePermission {
  id?: string;
  type?: string;
  role?: string;
  emailAddress?: string;
  domain?: string;
  displayName?: string;
}

export function truncate(text: string, max: number): { text: string; cut: boolean } {
  if (text.length <= max) return { text, cut: false };
  return { text: `${text.slice(0, max)}\n… (cut at ${max} characters)`, cut: true };
}

export function isReadableTextMime(mimeType: string): boolean {
  return (
    mimeType.startsWith("text/") ||
    mimeType === "application/json" ||
    mimeType === "application/xml" ||
    mimeType === "application/x-yaml"
  );
}

export function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function buildSearchQuery(options: { query?: string; mimeType?: string; folderId?: string }): string {
  const clauses = ["trashed = false"];
  if (options.query?.trim()) {
    const escaped = escapeDriveQuery(options.query.trim());
    clauses.push(`(name contains '${escaped}' or fullText contains '${escaped}')`);
  }
  if (options.mimeType?.trim()) {
    clauses.push(`mimeType = '${escapeDriveQuery(options.mimeType.trim())}'`);
  }
  if (options.folderId?.trim()) {
    clauses.push(`'${escapeDriveQuery(options.folderId.trim())}' in parents`);
  }
  return clauses.join(" and ");
}

export function buildMultipartRelated(metadata: Record<string, unknown>, content: string, contentType: string): { body: Uint8Array; header: string } {
  const boundary = "alter_drive_multipart_boundary_7f3a";
  const payload = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${contentType}; charset=UTF-8`,
    "",
    content,
    `--${boundary}--`,
    "",
  ].join("\r\n");
  return {
    body: new TextEncoder().encode(payload),
    header: `multipart/related; boundary=${boundary}`,
  };
}

export function formatFile(file: DriveFile): string {
  const lines = [`${file.name ?? "(untitled)"} (id: ${file.id ?? "unknown"})`];
  const meta = [file.mimeType, file.modifiedTime ? `modified ${file.modifiedTime}` : undefined, file.size ? `${file.size} B` : undefined].filter(Boolean);
  if (meta.length) lines.push(meta.join(" · "));
  if (file.owners?.length) {
    lines.push(`Owner: ${file.owners.map((o) => o.emailAddress ?? o.displayName ?? "unknown").join(", ")}`);
  }
  if (file.webViewLink) lines.push(file.webViewLink);
  return lines.join("\n");
}

export function formatPermission(perm: DrivePermission): string {
  const who = perm.emailAddress ?? perm.domain ?? (perm.type === "anyone" ? "anyone with link" : perm.displayName ?? "unknown");
  return `[${perm.role ?? "unknown"}] ${perm.type ?? "unknown"}: ${who} (id: ${perm.id ?? "unknown"})`;
}

export function errorDetail(body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    return parsed.error?.message ?? "";
  } catch {
    return "";
  }
}
