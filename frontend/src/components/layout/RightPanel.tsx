"use client";

import { Badge, Box, Tab, Tabs } from "@mui/material";
import { useState } from "react";
import { useSelector } from "react-redux";
import AuthoringPanel from "@/components/ai/AuthoringPanel";
import SidePanelEditor from "@/components/editor/SidePanelEditor";
import ExportPanel from "@/components/export/ExportPanel";
import UpgradePanel from "@/components/upgrades/UpgradePanel";
import type { RootState } from "@/store/store";

type RightTab = "editor" | "ai" | "export" | "upgrades";

export default function RightPanel() {
  const { agents, organizationId, resources, selectedAgentId, upgrades } = useSelector(
    (state: RootState) => state.builder
  );
  const selectedAgent = agents.find((agent) => agent.id === selectedAgentId) ?? agents[0] ?? null;
  const [tab, setTab] = useState<RightTab>("editor");

  return (
    <Box
      sx={{
        bgcolor: "background.paper",
        borderLeft: { lg: "1px solid #dbe3ef" },
        display: "grid",
        gridTemplateRows: "auto minmax(0, 1fr)",
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden"
      }}
    >
      <Tabs
        aria-label="Builder panels"
        onChange={(_, value: RightTab) => setTab(value)}
        sx={{ borderBottom: "1px solid #dbe3ef", minHeight: 44, px: 1 }}
        value={tab}
        variant="fullWidth"
      >
        <Tab label="Editor" sx={{ minHeight: 44 }} value="editor" />
        <Tab label="AI" sx={{ minHeight: 44 }} value="ai" />
        <Tab label="Export" sx={{ minHeight: 44 }} value="export" />
        <Tab
          label={
            <Badge badgeContent={upgrades.length} color="warning" sx={{ "& .MuiBadge-badge": { right: -10 } }}>
              Upgrades
            </Badge>
          }
          sx={{ minHeight: 44 }}
          value="upgrades"
        />
      </Tabs>

      <Box
        sx={{
          // Stretch the active panel into a bounded row (minmax(0, 1fr) lets it
          // shrink below content size) so each panel's internal overflow scrolls.
          display: "grid",
          gridTemplateRows: "minmax(0, 1fr)",
          minHeight: 0,
          minWidth: 0,
          overflow: "hidden"
        }}
      >
        {tab === "editor" ? <SidePanelEditor agent={selectedAgent} resources={resources} /> : null}
        {tab === "ai" ? <AuthoringPanel organizationId={organizationId} resources={resources} /> : null}
        {tab === "export" ? <ExportPanel agent={selectedAgent} /> : null}
        {tab === "upgrades" ? <UpgradePanel agentId={selectedAgent?.id ?? null} upgrades={upgrades} /> : null}
      </Box>
    </Box>
  );
}
