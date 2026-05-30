"use client";

import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import SendIcon from "@mui/icons-material/Send";
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from "@mui/material";
import { type FormEvent, useMemo, useState } from "react";
import { apiPost } from "@/lib/api/client";
import type {
  AiAuthoringJob,
  ExpandResourceRequest,
  GenerateAgentRequest,
  Resource,
  UUID
} from "@/lib/api/types";

interface AuthoringPanelProps {
  organizationId: UUID | null;
  resources: Resource[];
}

type AuthoringMode = "draft" | "expand";
type SubmissionState = "idle" | "submitting" | "succeeded" | "failed";

export default function AuthoringPanel({ organizationId, resources }: AuthoringPanelProps) {
  const [mode, setMode] = useState<AuthoringMode>("draft");
  const [intent, setIntent] = useState("");
  const [instruction, setInstruction] = useState("");
  const [resourceId, setResourceId] = useState<UUID>("");
  const [error, setError] = useState<string | null>(null);
  const [lastJob, setLastJob] = useState<AiAuthoringJob | null>(null);
  const [submissionState, setSubmissionState] = useState<SubmissionState>("idle");

  const selectedResourceId = useMemo(() => {
    if (resources.some((resource) => resource.id === resourceId)) {
      return resourceId;
    }

    return resources[0]?.id ?? "";
  }, [resourceId, resources]);

  const isSubmitting = submissionState === "submitting";
  const canGenerateDraft = Boolean(organizationId && intent.trim()) && !isSubmitting;
  const canExpandResource = Boolean(selectedResourceId && instruction.trim()) && !isSubmitting;
  const statusLabel = isSubmitting ? "Running" : lastJob?.status ?? "Ready";
  const statusColor: "error" | "success" | "secondary" =
    submissionState === "failed" ? "error" : submissionState === "succeeded" ? "success" : "secondary";

  async function submitAiJob<TRequest extends GenerateAgentRequest | ExpandResourceRequest>(
    path: string,
    request: TRequest
  ) {
    setError(null);
    setSubmissionState("submitting");

    try {
      const job = await apiPost<AiAuthoringJob>(path, request);
      setLastJob(job);
      setSubmissionState(job.status === "failed" ? "failed" : job.status === "succeeded" ? "succeeded" : "idle");
      setError(job.error);
    } catch (caughtError) {
      setSubmissionState("failed");
      setError(caughtError instanceof Error ? caughtError.message : "AI authoring request failed.");
    }
  }

  function handleGenerateDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!organizationId || !intent.trim()) {
      return;
    }

    void submitAiJob("ai/generate-agent", { organization: organizationId, intent: intent.trim() });
  }

  function handleExpandResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedResourceId || !instruction.trim()) {
      return;
    }

    void submitAiJob("ai/expand-resource", { resource: selectedResourceId, instruction: instruction.trim() });
  }

  return (
    <Box
      component="section"
      aria-label="AI authoring"
      sx={{
        bgcolor: "background.paper",
        borderBottom: "1px solid #dbe3ef",
        borderLeft: { lg: "1px solid #dbe3ef" },
        minHeight: 0,
        minWidth: 0,
        p: 2
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="h2" variant="h2" noWrap>
            AI Authoring
          </Typography>
        </Box>
        <Chip color={statusColor} icon={<AutoAwesomeIcon />} label={statusLabel} size="small" variant="outlined" />
      </Stack>

      <Tabs
        aria-label="AI authoring mode"
        onChange={(_, value: AuthoringMode) => {
          setError(null);
          setMode(value);
        }}
        sx={{ mb: 1.5, minHeight: 36 }}
        value={mode}
      >
        <Tab icon={<ArticleOutlinedIcon fontSize="small" />} iconPosition="start" label="Draft" value="draft" />
        <Tab icon={<AutoAwesomeIcon fontSize="small" />} iconPosition="start" label="Expand" value="expand" />
      </Tabs>

      {mode === "draft" ? (
        <Box component="form" onSubmit={handleGenerateDraft}>
          <Stack spacing={1}>
            <TextField
              fullWidth
              label="Intent"
              minRows={3}
              multiline
              onChange={(event) => setIntent(event.target.value)}
              size="small"
              value={intent}
            />
            <Button
              disabled={!canGenerateDraft}
              startIcon={<SendIcon />}
              type="submit"
              variant="contained"
            >
              Generate draft
            </Button>
            {error ? (
              <Typography color="error" variant="caption">
                {error}
              </Typography>
            ) : null}
          </Stack>
        </Box>
      ) : (
        <Box component="form" onSubmit={handleExpandResource}>
          <Stack spacing={1}>
            <TextField
              fullWidth
              label="Resource"
              onChange={(event) => setResourceId(event.target.value)}
              select
              size="small"
              value={selectedResourceId}
            >
              {resources.map((resource) => (
                <MenuItem key={resource.id} value={resource.id}>
                  {resource.title}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              label="Instruction"
              minRows={3}
              multiline
              onChange={(event) => setInstruction(event.target.value)}
              size="small"
              value={instruction}
            />
            <Button
              disabled={!canExpandResource}
              startIcon={<AutoAwesomeIcon />}
              type="submit"
              variant="outlined"
            >
              Create version
            </Button>
            {error ? (
              <Typography color="error" variant="caption">
                {error}
              </Typography>
            ) : null}
          </Stack>
        </Box>
      )}
    </Box>
  );
}
