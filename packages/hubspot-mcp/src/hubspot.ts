// Pure helpers for HubSpot CRM APIs: object paths, default properties and formatting.
export const HUBSPOT_API = "https://api.hubapi.com";
export const HUBSPOT_ID = /^[0-9]{1,32}$/;
export const MAX_OUTPUT_CHARS = 30_000;

export type HubSpotObjectType = "contacts" | "companies" | "deals" | "tickets";

export const DEFAULT_PROPERTIES: Record<HubSpotObjectType, string[]> = {
  contacts: ["firstname", "lastname", "email", "phone", "company", "jobtitle", "lifecyclestage"],
  companies: ["name", "domain", "industry", "city", "country", "numberofemployees"],
  deals: ["dealname", "amount", "dealstage", "pipeline", "closedate", "hubspot_owner_id"],
  tickets: ["subject", "content", "hs_pipeline", "hs_pipeline_stage", "hs_ticket_priority", "hubspot_owner_id"],
};

export function objectBaseUrl(objectType: HubSpotObjectType): string {
  // Matches Alter's attested HubSpot operation catalog.
  return objectType === "tickets"
    ? `${HUBSPOT_API}/crm/objects/2026-09/tickets`
    : `${HUBSPOT_API}/crm/v3/objects/${objectType}`;
}

export interface HubSpotRecord {
  id: string;
  properties?: Record<string, string | null | undefined>;
  createdAt?: string;
  updatedAt?: string;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n… (cut at ${max} characters)`;
}

export function formatRecord(objectType: HubSpotObjectType, record: HubSpotRecord): string {
  const props = record.properties ?? {};
  const label =
    objectType === "contacts"
      ? [props.firstname, props.lastname].filter(Boolean).join(" ") || props.email || "(unnamed contact)"
      : objectType === "companies"
        ? props.name || props.domain || "(unnamed company)"
        : objectType === "deals"
          ? props.dealname || "(unnamed deal)"
          : props.subject || "(untitled ticket)";
  const filled = Object.entries(props)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
    .map(([k, v]) => `  ${k}: ${truncate(String(v).trim(), 500)}`);
  return [`[${objectType.slice(0, -1)}] ${label} (id: ${record.id})`, ...filled].join("\n");
}

export function errorDetail(body: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: string; category?: string };
    return [parsed.category, parsed.message].filter(Boolean).join(": ");
  } catch {
    return "";
  }
}
