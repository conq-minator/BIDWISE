export interface NormalizedRetainItem {
  content: string;
  timestamp: string;
  context: string;
  tags: string[];
  metadata: Record<string, string>;
}

export interface IngestionAdapter {
  readonly id: string;
  readonly label: string;
  readonly status: "ACTIVE" | "OAUTH_READY";
  listSources(): Promise<Array<{ id: string; name: string }>>;
  fetchDocuments(sourceId: string): Promise<Array<{ filename: string; text: string }>>;
  normalizeToRetainItems(
    docs: Array<{ filename: string; text: string; metadata?: Record<string, string> }>
  ): NormalizedRetainItem[];
}

export const ENTERPRISE_OAUTH_CONNECTORS: Array<{
  id: string;
  name: string;
  category: "Storage" | "CRM" | "Messaging";
  status: "Enterprise OAuth Ready — Connect API Key / OAuth";
  description: string;
}> = [
  {
    id: "google-drive",
    name: "Google Drive",
    category: "Storage",
    status: "Enterprise OAuth Ready — Connect API Key / OAuth",
    description: "Sync approved proposal folders and SOW templates into Hindsight Knowledge Bank.",
  },
  {
    id: "hubspot",
    name: "HubSpot CRM",
    category: "CRM",
    status: "Enterprise OAuth Ready — Connect API Key / OAuth",
    description: "Stream Closed-Won and Closed-Lost deal properties and competitor tags automatically.",
  },
  {
    id: "slack",
    name: "Slack (#wins-and-losses)",
    category: "Messaging",
    status: "Enterprise OAuth Ready — Connect API Key / OAuth",
    description: "Capture post-mortem deal threads and loss debriefs in real time.",
  },
];
