// Typed fetch helpers for the Forge API. Paths are normalized to Django's trailing-slash routes.

import type {
  Agent,
  AgentInput,
  ApplyUpgradesRequest,
  ApplyUpgradesResponse,
  CompileRequest,
  CompileResponse,
  ExportTargetsResponse,
  Resource,
  ResourceCreateInput,
  ResourceVersion,
  ResourceVersionInput,
  TenancyContext,
  UpgradeRow,
  UUID
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/$/, "");

export type ApiUrl = `${string}/api/${string}/`;

export function toApiUrl(path: string): ApiUrl {
  const canonicalPath = path.replace(/^\/+/, "").replace(/^api\/?/, "").replace(/\/+$/, "");
  const suffix = canonicalPath ? `${canonicalPath}/` : "";
  return `${API_BASE}/api/${suffix}` as ApiUrl;
}

async function parseJson<T>(response: Response, method: string, url: string): Promise<T> {
  if (!response.ok) {
    throw new Error(`${method} ${url} failed with ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const url = toApiUrl(path);
  const response = await fetch(url, { credentials: "include" });
  return parseJson<T>(response, "GET", url);
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const url = toApiUrl(path);
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return parseJson<T>(response, "POST", url);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const url = toApiUrl(path);
  const response = await fetch(url, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return parseJson<T>(response, "PATCH", url);
}

export async function fetchTenancyContext(): Promise<TenancyContext> {
  return apiGet<TenancyContext>("tenancy/context");
}

export async function fetchResources(): Promise<Resource[]> {
  return apiGet<Resource[]>("library/resources");
}

export async function fetchAgents(): Promise<Agent[]> {
  return apiGet<Agent[]>("agents");
}

export async function createAgent(input: AgentInput): Promise<Agent> {
  return apiPost<Agent>("agents", input);
}

export async function updateAgent(id: UUID, patch: Partial<AgentInput>): Promise<Agent> {
  return apiPatch<Agent>(`agents/${id}`, patch);
}

export async function createResource(input: ResourceCreateInput): Promise<Resource> {
  return apiPost<Resource>("library/resources", input);
}

export async function createResourceVersion(
  resourceId: UUID,
  input: ResourceVersionInput
): Promise<ResourceVersion> {
  return apiPost<ResourceVersion>(`library/resources/${resourceId}/versions`, input);
}

export async function compileAgent(id: UUID, request: CompileRequest = {}): Promise<CompileResponse> {
  return apiPost<CompileResponse>(`agents/${id}/compile`, request);
}

export async function fetchExportTargets(): Promise<ExportTargetsResponse> {
  return apiGet<ExportTargetsResponse>("agents/export-targets");
}

export async function fetchUpgrades(id: UUID): Promise<UpgradeRow[]> {
  return apiGet<UpgradeRow[]>(`agents/${id}/upgrades`);
}

export async function applyUpgrades(
  id: UUID,
  request: ApplyUpgradesRequest
): Promise<ApplyUpgradesResponse> {
  return apiPost<ApplyUpgradesResponse>(`agents/${id}/upgrades/apply`, request);
}
