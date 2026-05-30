import { afterEach, describe, expect, it, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import builderReducer, { loadBuilderData } from "./builderSlice";

// Regression: AI authoring must work on a fresh database with zero agents.
// The active organization is sourced from tenancy context, not from a selected
// agent, so "Generate draft" can enable for a user who has not created an agent.
describe("builder tenancy context", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sources the active organization from tenancy context when there are no agents", async () => {
    const fetchMock = vi.fn(async (input: string) => {
      const url = String(input);
      if (url.includes("tenancy/context")) {
        return {
          ok: true,
          json: async () => ({
            memberships: [
              {
                id: "m-1",
                organization: { id: "org-1", name: "Acme", slug: "acme" },
                team: null,
                role: "owner"
              }
            ]
          })
        };
      }
      // library/resources and agents both empty on a fresh database.
      return { ok: true, json: async () => [] };
    });
    vi.stubGlobal("fetch", fetchMock);

    const store = configureStore({ reducer: { builder: builderReducer } });
    await store.dispatch(loadBuilderData());

    const state = store.getState().builder;
    expect(state.agents).toEqual([]);
    expect(state.organizationId).toBe("org-1");
  });
});
