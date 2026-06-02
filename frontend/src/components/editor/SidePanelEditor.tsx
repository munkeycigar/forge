"use client";

import AddIcon from "@mui/icons-material/Add";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import SaveIcon from "@mui/icons-material/Save";
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { saveAgentThunk } from "@/store/builderSlice";
import type { Agent, Resource, ResourceType, UUID } from "@/lib/api/types";
import type { AppDispatch } from "@/store/store";

interface DraftPin {
  resourceVersionId: UUID;
  resourceId: UUID;
  resourceType: ResourceType;
  title: string;
}

interface SidePanelEditorProps {
  agent: Agent | null;
  resources: Resource[];
}

function buildDraftPins(agent: Agent | null, resourcesById: Map<UUID, Resource>): DraftPin[] {
  return [...(agent?.pins ?? [])]
    .sort((first, second) => first.sortOrder - second.sortOrder)
    .map((pin) => ({
      resourceVersionId: pin.resourceVersionId,
      resourceId: pin.resourceId,
      resourceType: pin.resourceType,
      title: resourcesById.get(pin.resourceId)?.title ?? pin.resourceId
    }));
}

export default function SidePanelEditor({ agent, resources }: SidePanelEditorProps) {
  const dispatch = useDispatch<AppDispatch>();
  const resourcesById = useMemo(() => new Map(resources.map((resource) => [resource.id, resource])), [resources]);

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [instructions, setInstructions] = useState("");
  const [includeToolSchemas, setIncludeToolSchemas] = useState(true);
  const [pins, setPins] = useState<DraftPin[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reseed the draft whenever a different agent is selected or the selected
  // agent is refreshed (updatedAt changes) after a successful save.
  useEffect(() => {
    setName(agent?.name ?? "");
    setRole(agent?.role ?? "");
    setInstructions(agent?.instructions ?? "");
    setIncludeToolSchemas(Boolean(agent?.compilationSettings?.includeToolSchemas ?? true));
    setPins(buildDraftPins(agent, resourcesById));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent?.id, agent?.updatedAt]);

  const pinnedIds = useMemo(() => new Set(pins.map((pin) => pin.resourceVersionId)), [pins]);
  const pinnableResources = useMemo(
    () => resources.filter((resource) => resource.latest_version && !pinnedIds.has(resource.latest_version.id)),
    [resources, pinnedIds]
  );

  const dirty = useMemo(() => {
    if (!agent) {
      return false;
    }
    const baseline = buildDraftPins(agent, resourcesById);
    const samePins =
      baseline.length === pins.length &&
      baseline.every((pin, index) => pin.resourceVersionId === pins[index]?.resourceVersionId);
    return (
      name !== agent.name ||
      role !== agent.role ||
      instructions !== agent.instructions ||
      includeToolSchemas !== Boolean(agent.compilationSettings?.includeToolSchemas ?? true) ||
      !samePins
    );
  }, [agent, resourcesById, name, role, instructions, includeToolSchemas, pins]);

  function addPin(resource: Resource) {
    if (!resource.latest_version) {
      return;
    }
    setPins((current) => [
      ...current,
      {
        resourceVersionId: resource.latest_version!.id,
        resourceId: resource.id,
        resourceType: resource.resource_type,
        title: resource.title
      }
    ]);
  }

  function removePin(resourceVersionId: UUID) {
    setPins((current) => current.filter((pin) => pin.resourceVersionId !== resourceVersionId));
  }

  function movePin(index: number, direction: -1 | 1) {
    setPins((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) {
        return current;
      }
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function handleSave() {
    if (!agent) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await dispatch(
        saveAgentThunk({
          id: agent.id,
          patch: {
            name,
            role,
            instructions,
            compilationSettings: { ...(agent.compilationSettings ?? {}), includeToolSchemas },
            pins: pins.map((pin, index) => ({ resourceVersionId: pin.resourceVersionId, sortOrder: index }))
          }
        })
      ).unwrap();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not save the agent.");
    } finally {
      setSaving(false);
    }
  }

  if (!agent) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", p: 3, textAlign: "center" }}>
        <Typography color="text.secondary" variant="body2">
          Select an agent, or use “New Agent” to start composing one.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "grid", gridTemplateRows: "auto minmax(0, 1fr)", minHeight: 0, overflow: "hidden" }}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", borderBottom: "1px solid #dbe3ef", minHeight: 48, px: 2 }}
      >
        <Typography component="h2" sx={{ flex: 1 }} variant="h2" noWrap>
          Editor
        </Typography>
        <Button
          disabled={!dirty || saving}
          onClick={handleSave}
          size="small"
          startIcon={<SaveIcon fontSize="small" />}
          variant="contained"
        >
          {saving ? "Saving…" : "Save"}
        </Button>
      </Stack>

      <Box sx={{ minHeight: 0, overflow: "auto", p: 2 }}>
        <Stack spacing={2}>
          {error ? (
            <Typography color="error" variant="caption">
              {error}
            </Typography>
          ) : null}
          <TextField fullWidth label="Agent name" onChange={(e) => setName(e.target.value)} size="small" value={name} />
          <TextField
            fullWidth
            label="Role"
            minRows={4}
            multiline
            onChange={(e) => setRole(e.target.value)}
            placeholder="You are a senior engineer who…"
            value={role}
          />
          <TextField
            fullWidth
            label="Instructions"
            minRows={6}
            multiline
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="How the agent should operate, review, or build…"
            value={instructions}
          />

          <Divider />

          <Box>
            <Typography component="h3" sx={{ fontSize: "0.875rem", fontWeight: 700, mb: 1 }}>
              Compilation
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={includeToolSchemas}
                  onChange={(e) => setIncludeToolSchemas(e.target.checked)}
                  size="small"
                />
              }
              label="Include tool schemas"
            />
          </Box>

          <Divider />

          <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
              <Typography component="h3" sx={{ flex: 1, fontSize: "0.875rem", fontWeight: 700 }}>
                Pinned resources
              </Typography>
              <Chip label={pins.length} size="small" />
            </Stack>

            <TextField
              fullWidth
              label="Add resource"
              onChange={(event) => {
                const resource = resources.find((item) => item.id === event.target.value);
                if (resource) {
                  addPin(resource);
                }
              }}
              select
              size="small"
              sx={{ mb: 1.5 }}
              value=""
              disabled={!pinnableResources.length}
              helperText={pinnableResources.length ? undefined : "All available resources are pinned."}
            >
              {pinnableResources.map((resource) => (
                <MenuItem key={resource.id} value={resource.id}>
                  {resource.title} · {resource.resource_type}
                </MenuItem>
              ))}
            </TextField>

            {pins.length ? (
              <Stack spacing={1}>
                {pins.map((pin, index) => (
                  <Box key={pin.resourceVersionId} sx={{ border: "1px solid #dbe3ef", borderRadius: 1, p: 1 }}>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                      <Typography noWrap sx={{ flex: 1, fontSize: "0.8125rem", fontWeight: 700 }}>
                        {index + 1}. {pin.title}
                      </Typography>
                      <Chip label={pin.resourceType} size="small" variant="outlined" />
                      <IconButton aria-label="Move up" disabled={index === 0} onClick={() => movePin(index, -1)} size="small">
                        <ArrowUpwardIcon fontSize="inherit" />
                      </IconButton>
                      <IconButton
                        aria-label="Move down"
                        disabled={index === pins.length - 1}
                        onClick={() => movePin(index, 1)}
                        size="small"
                      >
                        <ArrowDownwardIcon fontSize="inherit" />
                      </IconButton>
                      <IconButton aria-label="Remove" onClick={() => removePin(pin.resourceVersionId)} size="small">
                        <DeleteOutlineIcon fontSize="inherit" />
                      </IconButton>
                    </Stack>
                  </Box>
                ))}
              </Stack>
            ) : (
              <Stack alignItems="center" spacing={1} sx={{ py: 2 }}>
                <Typography color="text.secondary" variant="body2">
                  No resources pinned.
                </Typography>
                <AddIcon color="disabled" fontSize="small" />
                <Typography color="text.secondary" variant="caption" sx={{ textAlign: "center" }}>
                  Add coding standards and skills from the library above.
                </Typography>
              </Stack>
            )}
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}
