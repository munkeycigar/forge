// Redux state for the Forge builder workspace.

import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import {
  applyUpgrades,
  createAgent,
  createResource,
  createResourceVersion,
  fetchAgents,
  fetchResources,
  fetchTenancyContext,
  fetchUpgrades,
  updateAgent
} from "@/lib/api/client";
import type {
  Agent,
  AgentInput,
  ApplyUpgradeSelection,
  Resource,
  ResourceCreateInput,
  ResourceVersion,
  ResourceVersionInput,
  UpgradeRow,
  UUID
} from "@/lib/api/types";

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

export const createAgentThunk = createAsyncThunk(
  "builder/createAgent",
  async (input: AgentInput, { dispatch }) => {
    const agent = await createAgent(input);
    await dispatch(loadBuilderData());
    return agent;
  }
);

export const saveAgentThunk = createAsyncThunk(
  "builder/saveAgent",
  async ({ id, patch }: { id: UUID; patch: Partial<AgentInput> }, { dispatch }) => {
    const agent = await updateAgent(id, patch);
    await dispatch(loadBuilderData());
    return agent;
  }
);

export const createResourceThunk = createAsyncThunk(
  "builder/createResource",
  async (input: ResourceCreateInput, { dispatch }) => {
    const resource = await createResource(input);
    await dispatch(loadBuilderData());
    return resource;
  }
);

export const createResourceVersionThunk = createAsyncThunk(
  "builder/createResourceVersion",
  async (
    { resourceId, input }: { resourceId: UUID; input: ResourceVersionInput },
    { dispatch }
  ): Promise<ResourceVersion> => {
    const version = await createResourceVersion(resourceId, input);
    await dispatch(loadBuilderData());
    return version;
  }
);

export const fetchUpgradesThunk = createAsyncThunk("builder/fetchUpgrades", async (agentId: UUID) => {
  return fetchUpgrades(agentId);
});

export const applyUpgradesThunk = createAsyncThunk(
  "builder/applyUpgrades",
  async ({ agentId, upgrades }: { agentId: UUID; upgrades: ApplyUpgradeSelection[] }, { dispatch }) => {
    await applyUpgrades(agentId, { upgrades });
    await dispatch(loadBuilderData());
    const rows = await fetchUpgrades(agentId);
    dispatch(setUpgrades(rows));
    return rows;
  }
);

const builderSlice = createSlice({
  name: "builder",
  initialState,
  reducers: {
    selectAgent(state, action: PayloadAction<UUID | null>) {
      state.selectedAgentId = action.payload;
      state.selectedNodeId = null;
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
        // Preserve the current selection across refreshes; fall back to the
        // first agent only when the selection is gone (e.g. initial load).
        const selectionStillExists = action.payload.agents.some(
          (agent) => agent.id === state.selectedAgentId
        );
        state.selectedAgentId = selectionStillExists
          ? state.selectedAgentId
          : action.payload.agents[0]?.id ?? null;
      })
      .addCase(loadBuilderData.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Builder data could not be loaded.";
      })
      .addCase(createAgentThunk.fulfilled, (state, action) => {
        state.selectedAgentId = action.payload.id;
        state.selectedNodeId = null;
      })
      .addCase(saveAgentThunk.fulfilled, (state, action) => {
        state.selectedAgentId = action.payload.id;
      })
      .addCase(fetchUpgradesThunk.fulfilled, (state, action) => {
        state.upgrades = action.payload;
      });
  }
});

export const { selectAgent, selectNode, setUpgrades } = builderSlice.actions;
export default builderSlice.reducer;
