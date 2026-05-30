import { describe, expect, it } from "vitest";
import builderReducer, { loadBuilderData, selectAgent, selectNode } from "./builderSlice";
import type { BuilderState } from "./builderSlice";
import type { Agent, Resource } from "@/lib/api/types";

const resource: Resource = {
  id: "resource-1",
  organization: "org-1",
  team: null,
  resource_type: "skill",
  title: "Test Authoring",
  description: "Writes focused regression tests.",
  latest_version: {
    id: "version-1",
    version_number: 1,
    body: "Always test first.",
    schema: {},
    change_summary: "Initial version",
    created_at: "2026-05-29T00:00:00Z"
  },
  created_at: "2026-05-29T00:00:00Z",
  updated_at: "2026-05-29T00:00:00Z"
};

const agent: Agent = {
  id: "agent-1",
  organizationId: "org-1",
  teamId: null,
  name: "Software Development Agent",
  role: "Build tested software.",
  instructions: "Follow the team's engineering standards.",
  pins: [],
  canvas: { nodes: [], edges: [] },
  compilationSettings: { includeToolSchemas: true },
  createdAt: "2026-05-29T00:00:00Z",
  updatedAt: "2026-05-29T00:00:00Z"
};

describe("builder reducer", () => {
  it("stores loaded builder data and selects the first agent", () => {
    const state = builderReducer(
      undefined,
      loadBuilderData.fulfilled({ resources: [resource], agents: [agent], organizationId: "org-1" }, "", undefined)
    );

    expect(state.resources).toEqual([resource]);
    expect(state.agents).toEqual([agent]);
    expect(state.organizationId).toBe("org-1");
    expect(state.selectedAgentId).toBe("agent-1");
    expect(state.status).toBe("idle");
  });

  it("tracks selected agent and canvas node independently", () => {
    const initialState: BuilderState = {
      resources: [],
      agents: [],
      organizationId: null,
      selectedAgentId: null,
      selectedNodeId: null,
      upgrades: [],
      status: "idle",
      error: null
    };

    const selectedAgentState = builderReducer(initialState, selectAgent("agent-1"));
    const selectedNodeState = builderReducer(selectedAgentState, selectNode("node-1"));

    expect(selectedNodeState.selectedAgentId).toBe("agent-1");
    expect(selectedNodeState.selectedNodeId).toBe("node-1");
  });
});
