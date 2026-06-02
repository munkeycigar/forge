"use client";

import React, { useEffect } from "react";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import LogoutIcon from "@mui/icons-material/Logout";
import { Box, Button, Chip, LinearProgress, Stack, Typography } from "@mui/material";
import NextLink from "next/link";
import { useDispatch, useSelector } from "react-redux";
import AgentCanvas from "@/components/canvas/AgentCanvas";
import AgentToolbar from "@/components/canvas/AgentToolbar";
import RightPanel from "@/components/layout/RightPanel";
import ResourceLibrary from "@/components/library/ResourceLibrary";
import { logoutThunk } from "@/store/authSlice";
import { loadBuilderData, selectNode } from "@/store/builderSlice";
import type { AppDispatch, RootState } from "@/store/store";

type ForgeShellHeaderProps = {
  agentsCount: number;
  error: string | null;
  resourcesCount: number;
  status: RootState["builder"]["status"];
  upgradesCount: number;
  username?: string | null;
  onLogout?: () => void;
};

export function ForgeShellHeader({
  agentsCount,
  error,
  resourcesCount,
  status,
  upgradesCount,
  username,
  onLogout
}: ForgeShellHeaderProps) {
  return (
    <Box
      component="header"
      sx={{
        alignItems: "center",
        bgcolor: "background.paper",
        borderBottom: "1px solid #dbe3ef",
        display: "flex",
        flexWrap: "wrap",
        gap: 1,
        justifyContent: "space-between",
        minHeight: 56,
        px: 2,
        py: 0.75
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
        <Typography component="h1" variant="h1" noWrap>
          Forge
        </Typography>
        <Chip color="secondary" label="Builder" size="small" variant="outlined" />
      </Stack>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
        <Button
          component={NextLink}
          href="/guide"
          size="small"
          startIcon={<HelpOutlineIcon fontSize="small" />}
          sx={{ minWidth: 0 }}
          variant="text"
        >
          Help
        </Button>
        <Chip label={`${resourcesCount} resources`} size="small" />
        <Chip label={`${agentsCount} agents`} size="small" />
        <Chip
          color={upgradesCount ? "warning" : "default"}
          label={`${upgradesCount} upgrades`}
          size="small"
          variant={upgradesCount ? "outlined" : "filled"}
        />
        <Chip
          color={status === "failed" ? "error" : status === "loading" ? "primary" : "default"}
          label={status === "failed" ? error ?? "failed" : status}
          size="small"
          sx={{ maxWidth: 220 }}
        />
        {username ? (
          <>
            <Chip label={username} size="small" variant="outlined" />
            <Button
              onClick={onLogout}
              size="small"
              startIcon={<LogoutIcon fontSize="small" />}
              sx={{ minWidth: 0 }}
              variant="text"
            >
              Sign out
            </Button>
          </>
        ) : null}
      </Stack>
    </Box>
  );
}

export default function ForgeShell() {
  const dispatch = useDispatch<AppDispatch>();
  const { agents, error, resources, selectedAgentId, selectedNodeId, status, upgrades } = useSelector(
    (state: RootState) => state.builder
  );
  const username = useSelector((state: RootState) => state.auth.user?.username ?? null);
  const selectedAgent = agents.find((agent) => agent.id === selectedAgentId) ?? agents[0] ?? null;

  useEffect(() => {
    void dispatch(loadBuilderData());
  }, [dispatch]);

  return (
    <Box
      sx={{
        bgcolor: "background.default",
        color: "text.primary",
        display: "grid",
        gridTemplateRows: { xs: "auto 4px minmax(0, 1fr)", lg: "56px 4px minmax(0, 1fr)" },
        height: { lg: "100vh" },
        minHeight: "100vh"
      }}
    >
      <ForgeShellHeader
        agentsCount={agents.length}
        error={error}
        resourcesCount={resources.length}
        status={status}
        upgradesCount={upgrades.length}
        username={username}
        onLogout={() => dispatch(logoutThunk())}
      />

      <Box aria-hidden="true" sx={{ minHeight: 4 }}>{status === "loading" ? <LinearProgress /> : null}</Box>

      <Box
        component="main"
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "280px minmax(0, 1fr) 400px" },
          gridTemplateRows: { xs: "minmax(320px, auto) 520px minmax(760px, auto)", lg: "minmax(0, 1fr)" },
          minHeight: 0,
          overflow: { xs: "visible", lg: "hidden" }
        }}
      >
        <ResourceLibrary resources={resources} />
        <Box
          sx={{
            display: "grid",
            gridTemplateRows: "auto minmax(0, 1fr)",
            minHeight: 0,
            minWidth: 0,
            overflow: "hidden"
          }}
        >
          <AgentToolbar />
          <AgentCanvas
            agent={selectedAgent}
            selectedNodeId={selectedNodeId}
            onSelectNode={(nodeId) => dispatch(selectNode(nodeId))}
          />
        </Box>
        <RightPanel />
      </Box>
    </Box>
  );
}
