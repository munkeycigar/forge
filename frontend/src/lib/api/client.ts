// Typed fetch helpers for the Forge API. Paths are normalized to Django's trailing-slash routes.

import type {
  Agent,
  AgentInput,
  ApplyUpgradesRequest,
  ApplyUpgradesResponse,
  CompileRequest,
  CompileResponse,
  ExportTargetsResponse,
  MeResponse,
  Resource,
  ResourceCreateInput,
  ResourceVersion,
  ResourceVersionInput,
  TenancyContext,
  UpgradeRow,
  UUID
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/$/, "");

function readCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

// Django session auth enforces CSRF on writes; send the token from the cookie
// the backend set on /api/auth/me/.
function writeHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const csrfToken = readCookie("csrftoken");
  if (csrfToken) {
    headers["X-CSRFToken"] = csrfToken;
  }
  return headers;
}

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
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  return parseJson<T>(response, "GET", url);
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const url = toApiUrl(path);
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: writeHeaders(),
    body: JSON.stringify(body)
  });
  return parseJson<T>(response, "POST", url);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const url = toApiUrl(path);
  const response = await fetch(url, {
    method: "PATCH",
    credentials: "include",
    cache: "no-store",
    headers: writeHeaders(),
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

export async function fetchMe(): Promise<MeResponse | null> {
  const url = toApiUrl("auth/me");
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  if (response.status === 401 || response.status === 403) {
    return null;
  }
  return parseJson<MeResponse>(response, "GET", url);
}

export async function login(username: string, password: string): Promise<MeResponse> {
  const url = toApiUrl("auth/login");
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: writeHeaders(),
    body: JSON.stringify({ username, password })
  });
  if (!response.ok) {
    let detail = "Login failed.";
    try {
      const data = (await response.json()) as { detail?: string };
      if (typeof data.detail === "string") {
        detail = data.detail;
      }
    } catch {
      /* keep the default message */
    }
    throw new Error(detail);
  }
  return response.json() as Promise<MeResponse>;
}

export async function logout(): Promise<void> {
  const url = toApiUrl("auth/logout");
  await fetch(url, { method: "POST", credentials: "include", cache: "no-store", headers: writeHeaders() });
}
