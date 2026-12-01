// Pure helpers for Google Calendar API v3: time parsing, formatting and errors.
export const CALENDAR_API = "https://www.googleapis.com/calendar/v3";
export const MAX_OUTPUT_CHARS = 24_000;

export interface CalendarListEntry {
  id?: string;
  summary?: string;
  primary?: boolean;
  accessRole?: string;
  timeZone?: string;
}

export interface EventDateTime {
  dateTime?: string;
  date?: string;
  timeZone?: string;
}

export interface EventAttendee {
  email?: string;
  displayName?: string;
  responseStatus?: string;
  self?: boolean;
  organizer?: boolean;
}

export interface CalendarEvent {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: EventDateTime;
  end?: EventDateTime;
  organizer?: { email?: string; displayName?: string };
  attendees?: EventAttendee[];
  hangoutLink?: string;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n… (cut at ${max} characters)`;
}

/** Converts an ISO date ("2026-12-01") or RFC 3339 timestamp to Google's EventDateTime. */
export function toEventDateTime(value: string, timeZone?: string): EventDateTime {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return { date: trimmed };
  return { dateTime: trimmed, ...(timeZone ? { timeZone } : {}) };
}

export function formatWhen(start?: EventDateTime, end?: EventDateTime): string {
  const s = start?.dateTime ?? start?.date ?? "unknown";
  const e = end?.dateTime ?? end?.date;
  return e ? `${s} → ${e}` : s;
}

export function formatCalendar(cal: CalendarListEntry): string {
  const flags = [cal.primary ? "primary" : undefined, cal.accessRole, cal.timeZone].filter(Boolean);
  return `${cal.summary ?? "(untitled)"} (id: ${cal.id ?? "unknown"})${flags.length ? ` [${flags.join(" · ")}]` : ""}`;
}

export function formatEvent(event: CalendarEvent, verbose = false): string {
  const lines = [
    `${event.summary?.trim() || "(no title)"} (id: ${event.id ?? "unknown"})`,
    `When: ${formatWhen(event.start, event.end)}`,
  ];
  if (event.status && event.status !== "confirmed") lines.push(`Status: ${event.status}`);
  if (event.location) lines.push(`Location: ${event.location}`);
  if (event.hangoutLink) lines.push(`Meet: ${event.hangoutLink}`);
  if (event.organizer?.email) lines.push(`Organizer: ${event.organizer.displayName ? `${event.organizer.displayName} <${event.organizer.email}>` : event.organizer.email}`);
  if (event.attendees && event.attendees.length > 0) {
    const shown = event.attendees.slice(0, verbose ? 50 : 10).map((a) => `${a.email ?? a.displayName ?? "unknown"} (${a.responseStatus ?? "needsAction"})`);
    const extra = event.attendees.length > shown.length ? ` +${event.attendees.length - shown.length} more` : "";
    lines.push(`Attendees: ${shown.join(", ")}${extra}`);
  }
  if (verbose && event.description?.trim()) {
    lines.push(`Description:\n${truncate(event.description.trim(), 4000)}`);
  }
  if (event.htmlLink) lines.push(`Link: ${event.htmlLink}`);
  return lines.join("\n");
}

export function errorDetail(body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    return parsed.error?.message ?? "";
  } catch {
    return "";
  }
}
