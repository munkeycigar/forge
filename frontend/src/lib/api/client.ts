// Typed fetch helpers for the Forge API. Paths are normalized to Django's trailing-slash routes.

import type { Agent, Resource, TenancyContext } from "./types";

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

export async function fetchTenancyContext(): Promise<TenancyContext> {
  return apiGet<TenancyContext>("tenancy/context");
}

export async function fetchResources(): Promise<Resource[]> {
  return apiGet<Resource[]>("library/resources");
}

export async function fetchAgents(): Promise<Agent[]> {
  return apiGet<Agent[]>("agents");
}
