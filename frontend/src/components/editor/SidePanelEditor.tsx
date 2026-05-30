"use client";

import {
  Box,
  Chip,
  Divider,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography
} from "@mui/material";
import { useMemo } from "react";
import type { Agent, Resource } from "@/lib/api/types";

interface SidePanelEditorProps {
  agent: Agent | null;
  resources: Resource[];
  selectedNodeId: string | null;
}

export default function SidePanelEditor({ agent, resources, selectedNodeId }: SidePanelEditorProps) {
  const resourcesById = useMemo(() => new Map(resources.map((resource) => [resource.id, resource])), [resources]);
  const pinnedResources = useMemo(() => {
    return [...(agent?.pins ?? [])]
      .sort((first, second) => first.sortOrder - second.sortOrder)
      .map((pin) => ({
        pin,
        resource: resourcesById.get(pin.resourceId)
      }));
  }, [agent?.pins, resourcesById]);

  const includeToolSchemas = Boolean(agent?.compilationSettings?.includeToolSchemas);

  return (
    <Box
      component="aside"
      aria-label="Manifest editor"
      sx={{
        bgcolor: "background.paper",
        borderLeft: { lg: "1px solid #dbe3ef" },
        display: "grid",
        gridTemplateRows: "48px minmax(0, 1fr)",
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden"
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: "center",
          borderBottom: "1px solid #dbe3ef",
          minHeight: 48,
          px: 2
        }}
      >
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="h2" variant="h2" noWrap>
            Editor
          </Typography>
        </Box>
        <Chip label={selectedNodeId ?? "manifest"} size="small" variant="outlined" />
      </Stack>

      <Box sx={{ minHeight: 0, overflow: "auto", p: 2 }}>
        <Stack spacing={2}>
          <TextField
            fullWidth
            label="Agent name"
            size="small"
            value={agent?.name ?? ""}
            InputProps={{ readOnly: true }}
          />
          <TextField
            fullWidth
            label="Role"
            minRows={5}
            multiline
            value={agent?.role ?? ""}
            InputProps={{ readOnly: true }}
          />
          <TextField
            fullWidth
            label="Instructions"
            minRows={8}
            multiline
            value={agent?.instructions ?? ""}
            InputProps={{ readOnly: true }}
          />

          <Divider />

          <Box>
            <Typography component="h3" sx={{ fontSize: "0.875rem", fontWeight: 700, mb: 1 }}>
              Compilation
            </Typography>
            <FormControlLabel
              control={<Switch checked={includeToolSchemas} disabled size="small" />}
              label="Include tool schemas"
            />
          </Box>

          <Divider />

          <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
              <Typography component="h3" sx={{ flex: 1, fontSize: "0.875rem", fontWeight: 700 }}>
                Pinned resources
              </Typography>
              <Chip label={pinnedResources.length} size="small" />
            </Stack>

            {pinnedResources.length ? (
              <Stack spacing={1}>
                {pinnedResources.map(({ pin, resource }) => (
                  <Box
                    key={pin.id}
                    sx={{
                      border: "1px solid #dbe3ef",
                      borderRadius: 1,
                      p: 1.25
                    }}
                  >
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Typography noWrap sx={{ flex: 1, fontSize: "0.875rem", fontWeight: 700 }}>
                        {resource?.title ?? pin.resourceId}
                      </Typography>
                      <Chip label={pin.resourceType} size="small" variant="outlined" />
                    </Stack>
                    <Typography color="text.secondary" noWrap variant="caption">
                      Version {pin.resourceVersionId}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            ) : (
              <Typography color="text.secondary" variant="body2">
                No resources pinned.
              </Typography>
            )}
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}
