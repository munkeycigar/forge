import { afterEach, describe, expect, it, vi } from "vitest";
import { apiGet, toApiUrl } from "./client";

describe("API client URL handling", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("normalizes API paths to canonical trailing-slash URLs under /api/", () => {
    expect(toApiUrl("library/resources")).toBe("/api/library/resources/");
    expect(toApiUrl("/api/agents")).toBe("/api/agents/");
    expect(toApiUrl("/api/agents/")).toBe("/api/agents/");
  });

  it("emits canonical trailing-slash URLs when fetching", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => []
    });
    vi.stubGlobal("fetch", fetchMock);

    await apiGet("agents");

    expect(fetchMock).toHaveBeenCalledWith("/api/agents/", {
      credentials: "include",
      cache: "no-store"
    });
  });
});
