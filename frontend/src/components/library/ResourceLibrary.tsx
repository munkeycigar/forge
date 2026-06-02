"use client";

import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import {
  Box,
  Button,
  Chip,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from "@mui/material";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import NewResourceDialog from "@/components/library/NewResourceDialog";
import ResourcePreviewDialog from "@/components/library/ResourcePreviewDialog";
import type { Resource, ResourceType } from "@/lib/api/types";
import type { RootState } from "@/store/store";

type TypeFilter = "all" | ResourceType;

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
  const organizationId = useSelector((state: RootState) => state.builder.organizationId);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<Resource | null>(null);

  const filteredResources = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return resources.filter((resource) => {
      if (typeFilter !== "all" && resource.resource_type !== typeFilter) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return [resource.title, resource.description, resource.resource_type]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [query, resources, typeFilter]);

  return (
    <Box
      component="aside"
      aria-label="Resource library"
      sx={{
        bgcolor: "background.paper",
        borderRight: { lg: "1px solid #dbe3ef" },
        display: "grid",
        gridTemplateRows: "auto auto auto minmax(0, 1fr)",
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden"
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", borderBottom: "1px solid #dbe3ef", minHeight: 48, px: 2 }}
      >
        <Typography component="h2" sx={{ flex: 1 }} variant="h2" noWrap>
          Library
        </Typography>
        <Chip label={resources.length} size="small" variant="outlined" />
        <Button
          disabled={!organizationId}
          onClick={() => setCreating(true)}
          size="small"
          startIcon={<AddIcon fontSize="small" />}
          variant="outlined"
        >
          New
        </Button>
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

      <Box sx={{ borderBottom: "1px solid #e5edf7", px: 1.5, py: 1 }}>
        <ToggleButtonGroup
          aria-label="Filter by resource type"
          exclusive
          fullWidth
          onChange={(_, value: TypeFilter | null) => setTypeFilter(value ?? "all")}
          size="small"
          value={typeFilter}
        >
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="skill">Skills</ToggleButton>
          <ToggleButton value="ruleset">Rules</ToggleButton>
          <ToggleButton value="tool">Tools</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Box sx={{ minHeight: 0, overflow: "auto" }}>
        {filteredResources.length ? (
          <List dense disablePadding>
            {filteredResources.map((resource) => {
              const versionNumber = resource.latest_version?.version_number ?? 0;
              return (
                <ListItemButton
                  key={resource.id}
                  onClick={() => setPreview(resource)}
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
                    primaryTypographyProps={{ fontWeight: 700, noWrap: true, variant: "body2" }}
                    secondaryTypographyProps={{ color: "text.secondary", noWrap: true, variant: "caption" }}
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
            <Stack alignItems="center" spacing={1}>
              <Typography color="text.secondary" variant="body2">
                {resources.length ? "No resources match your filter." : "Your library is empty."}
              </Typography>
              {organizationId && !resources.length ? (
                <Typography color="text.secondary" variant="caption">
                  Create a ruleset (DRY, SOLID…) or run the starter-library seed.
                </Typography>
              ) : null}
            </Stack>
          </Box>
        )}
      </Box>

      <NewResourceDialog open={creating} organizationId={organizationId} onClose={() => setCreating(false)} />
      <ResourcePreviewDialog resource={preview} onClose={() => setPreview(null)} />
    </Box>
  );
}
