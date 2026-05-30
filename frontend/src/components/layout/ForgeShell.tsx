"use client";

// Initial builder shell. Detailed library, canvas, and editor modules land in later tasks.

import { Box, Chip, Divider, Stack, Typography } from "@mui/material";
import { useSelector } from "react-redux";
import type { RootState } from "@/store/store";

export default function ForgeShell() {
  const { agents, resources, status } = useSelector((state: RootState) => state.builder);

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "background.default",
        color: "text.primary",
        display: "grid",
        gridTemplateRows: "auto 1fr"
      }}
    >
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
          py: 1
        }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography component="h1" variant="h1" noWrap>
            Forge
          </Typography>
          <Chip color="secondary" label="Builder" size="small" variant="outlined" />
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Chip label={`${resources.length} resources`} size="small" />
          <Chip label={`${agents.length} agents`} size="small" />
          <Chip color={status === "failed" ? "error" : "primary"} label={status} size="small" />
        </Stack>
      </Box>

      <Box
        component="main"
        sx={{
          display: "grid",
          gap: 0,
          gridTemplateColumns: { xs: "1fr", lg: "280px 1fr 320px" },
          minHeight: 0
        }}
      >
        <WorkspacePane title="Library" detail="Versioned resources" />
        <WorkspacePane title="Canvas" detail="Agent structure" emphasis />
        <WorkspacePane title="Manifest" detail="Role, instructions, and pins" />
      </Box>
    </Box>
  );
}

function WorkspacePane({
  title,
  detail,
  emphasis = false
}: {
  title: string;
  detail: string;
  emphasis?: boolean;
}) {
  return (
    <Box
      sx={{
        bgcolor: emphasis ? "#f9fafb" : "background.paper",
        borderRight: { lg: "1px solid #dbe3ef" },
        display: "grid",
        gridTemplateRows: "48px auto 1fr",
        minHeight: { xs: 220, lg: "calc(100vh - 56px)" }
      }}
    >
      <Box sx={{ alignItems: "center", display: "flex", px: 2 }}>
        <Typography component="h2" variant="h2">
          {title}
        </Typography>
      </Box>
      <Divider />
      <Box sx={{ alignItems: "center", display: "flex", justifyContent: "center", p: 2 }}>
        <Typography color="text.secondary" variant="body2">
          {detail}
        </Typography>
      </Box>
    </Box>
  );
}
