import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { apiGet, toApiUrl } from "./client.ts";

describe("dependency-free API client checks", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("normalizes API paths to canonical trailing-slash URLs under /api/", () => {
    assert.equal(toApiUrl("library/resources"), "/api/library/resources/");
    assert.equal(toApiUrl("/api/agents"), "/api/agents/");
    assert.equal(toApiUrl("/api/agents/"), "/api/agents/");
  });

  it("uses canonical trailing-slash URLs when fetching", async () => {
    const fetchMock = mock.method(globalThis, "fetch", async () => {
      return new Response("[]", {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    });

    await apiGet("agents");

    assert.equal(fetchMock.mock.calls[0].arguments[0], "/api/agents/");
    assert.deepEqual(fetchMock.mock.calls[0].arguments[1], { credentials: "include", cache: "no-store" });
  });
});
