"use client";

import SearchIcon from "@mui/icons-material/Search";
import {
  Box,
  Chip,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { useMemo, useState } from "react";
import type { Resource, ResourceType } from "@/lib/api/types";

const resourceTypeLabels: Record<ResourceType, string> = {
  skill: "Skill",
  ruleset: "Ruleset",
  tool: "Tool"
};

const resourceTypeColors: Record<ResourceType, "primary" | "secondary" | "default"> = {
  skill: "primary",
  ruleset: "secondary",
  tool: "default"
};

export default function ResourceLibrary({ resources }: { resources: Resource[] }) {
  const [query, setQuery] = useState("");

  const filteredResources = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return resources;
    }

    return resources.filter((resource) => {
      return [resource.title, resource.description, resource.resource_type]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [query, resources]);

  return (
    <Box
      component="aside"
      aria-label="Resource library"
      sx={{
        bgcolor: "background.paper",
        borderRight: { lg: "1px solid #dbe3ef" },
        display: "grid",
        gridTemplateRows: "auto auto minmax(0, 1fr)",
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
            Library
          </Typography>
        </Box>
        <Chip label={resources.length} size="small" variant="outlined" />
      </Stack>

      <Box sx={{ borderBottom: "1px solid #e5edf7", p: 1.5 }}>
        <TextField
          aria-label="Search resources"
          fullWidth
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search resources"
          size="small"
          value={query}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            )
          }}
        />
      </Box>

      <Box sx={{ minHeight: 0, overflow: "auto" }}>
        {filteredResources.length ? (
          <List dense disablePadding>
            {filteredResources.map((resource) => {
              const versionNumber = resource.latest_version?.version_number ?? 0;

              return (
                <ListItemButton
                  key={resource.id}
                  sx={{
                    alignItems: "flex-start",
                    borderBottom: "1px solid #edf2f7",
                    gap: 1,
                    minHeight: 76,
                    px: 2,
                    py: 1.25
                  }}
                >
                  <ListItemText
                    primary={resource.title}
                    secondary={resource.description || `v${versionNumber}`}
                    primaryTypographyProps={{
                      fontWeight: 700,
                      noWrap: true,
                      variant: "body2"
                    }}
                    secondaryTypographyProps={{
                      color: "text.secondary",
                      noWrap: true,
                      variant: "caption"
                    }}
                    sx={{ minWidth: 0, my: 0 }}
                  />
                  <Stack spacing={0.5} sx={{ alignItems: "flex-end", flexShrink: 0 }}>
                    <Chip
                      color={resourceTypeColors[resource.resource_type]}
                      label={resourceTypeLabels[resource.resource_type]}
                      size="small"
                      variant="outlined"
                    />
                    <Typography color="text.secondary" variant="caption">
                      v{versionNumber}
                    </Typography>
                  </Stack>
                </ListItemButton>
              );
            })}
          </List>
        ) : (
          <Box sx={{ display: "grid", minHeight: 160, placeItems: "center", px: 2, textAlign: "center" }}>
            <Typography color="text.secondary" variant="body2">
              No resources found.
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
