import { describe, expect, it } from "vitest";
import builderReducer, { createAgentThunk, loadBuilderData } from "./builderSlice";
import type { BuilderState } from "./builderSlice";
import type { Agent } from "@/lib/api/types";

function makeAgent(id: string, name: string): Agent {
  return {
    id,
    organizationId: "org-1",
    teamId: null,
    name,
    role: "",
    instructions: "",
    pins: [],
    canvas: { nodes: [], edges: [] },
    compilationSettings: {},
    createdAt: "2026-05-29T00:00:00Z",
    updatedAt: "2026-05-29T00:00:00Z"
  };
}

const baseState: BuilderState = {
  resources: [],
  agents: [],
  organizationId: "org-1",
  selectedAgentId: "agent-2",
  selectedNodeId: null,
  upgrades: [],
  status: "idle",
  error: null
};

describe("builder write reducers", () => {
  it("preserves the selected agent across a data refresh", () => {
    const state = builderReducer(
      baseState,
      loadBuilderData.fulfilled(
        { resources: [], agents: [makeAgent("agent-1", "One"), makeAgent("agent-2", "Two")], organizationId: "org-1" },
        "",
        undefined
      )
    );
    expect(state.selectedAgentId).toBe("agent-2");
  });

  it("falls back to the first agent when the selection disappears", () => {
    const state = builderReducer(
      baseState,
      loadBuilderData.fulfilled(
        { resources: [], agents: [makeAgent("agent-9", "Nine")], organizationId: "org-1" },
        "",
        undefined
      )
    );
    expect(state.selectedAgentId).toBe("agent-9");
  });

  it("selects a newly created agent", () => {
    const created = makeAgent("agent-new", "Fresh Agent");
    const state = builderReducer(
      baseState,
      createAgentThunk.fulfilled(created, "", { organizationId: "org-1", name: "Fresh Agent", role: "", instructions: "" })
    );
    expect(state.selectedAgentId).toBe("agent-new");
    expect(state.selectedNodeId).toBeNull();
  });
});
