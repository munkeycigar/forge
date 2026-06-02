"use client";

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { createResourceThunk } from "@/store/builderSlice";
import type { ResourceType, UUID } from "@/lib/api/types";
import type { AppDispatch } from "@/store/store";

interface NewResourceDialogProps {
  open: boolean;
  organizationId: UUID | null;
  onClose: () => void;
}

const TYPE_OPTIONS: { value: ResourceType; label: string; hint: string }[] = [
  { value: "ruleset", label: "Ruleset", hint: "A coding standard or set of principles (DRY, SOLID, Redux patterns…)." },
  { value: "skill", label: "Skill", hint: "A capability the agent performs (code review, test authoring…)." },
  { value: "tool", label: "Tool", hint: "A tool schema (name, description, parameter JSON schema). Forge stores it; it does not call it." }
];

export default function NewResourceDialog({ open, organizationId, onClose }: NewResourceDialogProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [resourceType, setResourceType] = useState<ResourceType>("ruleset");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [body, setBody] = useState("");
  const [schemaText, setSchemaText] = useState("{}");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTool = resourceType === "tool";
  const typeHint = TYPE_OPTIONS.find((option) => option.value === resourceType)?.hint;

  function reset() {
    setResourceType("ruleset");
    setTitle("");
    setDescription("");
    setBody("");
    setSchemaText("{}");
    setError(null);
  }

  function handleClose() {
    if (submitting) {
      return;
    }
    reset();
    onClose();
  }

  async function handleSubmit() {
    if (!organizationId || !title.trim()) {
      return;
    }
    let schema: Record<string, unknown> = {};
    if (isTool) {
      try {
        schema = JSON.parse(schemaText || "{}");
      } catch {
        setError("Tool schema must be valid JSON.");
        return;
      }
    }
    setSubmitting(true);
    setError(null);
    try {
      await dispatch(
        createResourceThunk({
          organization: organizationId,
          resource_type: resourceType,
          title: title.trim(),
          description: description.trim(),
          body,
          schema
        })
      ).unwrap();
      reset();
      onClose();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not create the resource.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>New resource</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error ? (
            <Typography color="error" variant="caption">
              {error}
            </Typography>
          ) : null}
          <TextField
            label="Type"
            onChange={(event) => setResourceType(event.target.value as ResourceType)}
            select
            size="small"
            value={resourceType}
          >
            {TYPE_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          {typeHint ? (
            <Typography color="text.secondary" variant="caption">
              {typeHint}
            </Typography>
          ) : null}
          <TextField
            label="Title"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. DRY, SOLID, Redux Toolkit Patterns"
            size="small"
            value={title}
          />
          <TextField
            label="Description"
            onChange={(event) => setDescription(event.target.value)}
            placeholder="One-line summary"
            size="small"
            value={description}
          />
          <TextField
            label={isTool ? "Notes (optional)" : "Content"}
            minRows={6}
            multiline
            onChange={(event) => setBody(event.target.value)}
            placeholder="Paste an existing CLAUDE.md, .cursorrules, ESLint/Prettier config, or CONTRIBUTING.md — or write the guidance directly."
            value={body}
          />
          {isTool ? (
            <TextField
              label="Parameter JSON schema"
              minRows={5}
              multiline
              onChange={(event) => setSchemaText(event.target.value)}
              value={schemaText}
              sx={{ fontFamily: "monospace" }}
            />
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={submitting} onClick={handleClose}>
          Cancel
        </Button>
        <Button
          disabled={submitting || !organizationId || !title.trim()}
          onClick={handleSubmit}
          variant="contained"
        >
          {submitting ? "Creating…" : "Create resource"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
