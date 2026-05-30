// Redux state for the initial Forge builder workspace.

import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { fetchAgents, fetchResources, fetchTenancyContext } from "@/lib/api/client";
import type { Agent, Resource, UpgradeRow, UUID } from "@/lib/api/types";

export interface BuilderState {
  resources: Resource[];
  agents: Agent[];
  organizationId: UUID | null;
  selectedAgentId: UUID | null;
  selectedNodeId: string | null;
  upgrades: UpgradeRow[];
  status: "idle" | "loading" | "failed";
  error: string | null;
}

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

export const loadBuilderData = createAsyncThunk("builder/load", async () => {
  const [resources, agents, tenancy] = await Promise.all([
    fetchResources(),
    fetchAgents(),
    fetchTenancyContext()
  ]);
  // Source the active organization from tenancy context, not from a selected
  // agent, so AI authoring works on a fresh database with zero agents.
  const organizationId = tenancy.memberships[0]?.organization.id ?? null;
  return { resources, agents, organizationId };
});

const builderSlice = createSlice({
  name: "builder",
  initialState,
  reducers: {
    selectAgent(state, action: PayloadAction<UUID | null>) {
      state.selectedAgentId = action.payload;
    },
    selectNode(state, action: PayloadAction<string | null>) {
      state.selectedNodeId = action.payload;
    },
    setUpgrades(state, action: PayloadAction<UpgradeRow[]>) {
      state.upgrades = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadBuilderData.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(loadBuilderData.fulfilled, (state, action) => {
        state.status = "idle";
        state.resources = action.payload.resources;
        state.agents = action.payload.agents;
        state.organizationId = action.payload.organizationId;
        state.selectedAgentId = action.payload.agents[0]?.id ?? null;
      })
      .addCase(loadBuilderData.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Builder data could not be loaded.";
      });
  }
});

export const { selectAgent, selectNode, setUpgrades } = builderSlice.actions;
export default builderSlice.reducer;
