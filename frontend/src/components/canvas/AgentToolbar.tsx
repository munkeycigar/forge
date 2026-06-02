"use client";

import AddIcon from "@mui/icons-material/Add";
import { Box, Button, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { createAgentThunk, selectAgent } from "@/store/builderSlice";
import type { AppDispatch, RootState } from "@/store/store";

const NEW_AGENT_DEFAULTS = {
  name: "Untitled Agent",
  role: "",
  instructions: "",
  pins: [],
  canvas: { nodes: [], edges: [] },
  compilationSettings: {
    includeToolSchemas: true,
    export: { targets: ["claude", "agents"], canonical: "claude", referenceMode: true }
  }
};

export default function AgentToolbar() {
  const dispatch = useDispatch<AppDispatch>();
  const { agents, organizationId, selectedAgentId } = useSelector((state: RootState) => state.builder);
  const [creating, setCreating] = useState(false);

  const activeId = selectedAgentId ?? agents[0]?.id ?? "";

  async function handleNewAgent() {
    if (!organizationId) {
      return;
    }
    setCreating(true);
    try {
      await dispatch(createAgentThunk({ organizationId, ...NEW_AGENT_DEFAULTS })).unwrap();
    } finally {
      setCreating(false);
    }
  }

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: "center",
        bgcolor: "background.paper",
        borderBottom: "1px solid #dbe3ef",
        minHeight: 48,
        px: 1.5,
        py: 0.75
      }}
    >
      <Typography sx={{ color: "text.secondary", fontSize: "0.75rem", fontWeight: 700 }}>AGENT</Typography>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {agents.length ? (
          <TextField
            aria-label="Select agent"
            fullWidth
            onChange={(event) => dispatch(selectAgent(event.target.value))}
            select
            size="small"
            value={activeId}
          >
            {agents.map((agent) => (
              <MenuItem key={agent.id} value={agent.id}>
                {agent.name}
              </MenuItem>
            ))}
          </TextField>
        ) : (
          <Typography color="text.secondary" variant="body2">
            No agents yet — create one to start composing.
          </Typography>
        )}
      </Box>
      <Tooltip title={organizationId ? "Create a new agent" : "Join an organization to create agents"}>
        <span>
          <Button
            disabled={!organizationId || creating}
            onClick={handleNewAgent}
            size="small"
            startIcon={<AddIcon />}
            variant="contained"
          >
            New Agent
          </Button>
        </span>
      </Tooltip>
    </Stack>
  );
}
