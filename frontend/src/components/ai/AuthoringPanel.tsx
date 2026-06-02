"use client";

import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import SaveIcon from "@mui/icons-material/Save";
import SendIcon from "@mui/icons-material/Send";
import {
  Box,
  Button,
  Chip,
  Divider,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from "@mui/material";
import { type FormEvent, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { apiPost, createResource } from "@/lib/api/client";
import { createAgentThunk, loadBuilderData } from "@/store/builderSlice";
import type {
  AgentPinInput,
  AiAuthoringJob,
  ExpandResourceRequest,
  GenerateAgentRequest,
  Resource,
  ResourceType,
  UUID
} from "@/lib/api/types";
import type { AppDispatch } from "@/store/store";

interface AuthoringPanelProps {
  organizationId: UUID | null;
  resources: Resource[];
}

interface DraftResource {
  type?: string;
  title?: string;
  body?: string;
}

interface AgentDraft {
  title?: string;
  role?: string;
  instructions?: string;
  resources?: DraftResource[];
  pins?: string[];
}

type AuthoringMode = "draft" | "expand";
type SubmissionState = "idle" | "submitting" | "succeeded" | "failed";

function normalizeResourceType(value: unknown): ResourceType {
  return value === "skill" || value === "tool" ? value : "ruleset";
}

export default function AuthoringPanel({ organizationId, resources }: AuthoringPanelProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [mode, setMode] = useState<AuthoringMode>("draft");
  const [intent, setIntent] = useState("");
  const [instruction, setInstruction] = useState("");
  const [resourceId, setResourceId] = useState<UUID>("");
  const [error, setError] = useState<string | null>(null);
  const [lastJob, setLastJob] = useState<AiAuthoringJob | null>(null);
  const [submissionState, setSubmissionState] = useState<SubmissionState>("idle");
  const [savingDraft, setSavingDraft] = useState(false);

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

  const draft: AgentDraft | null =
    mode === "draft" && lastJob?.type === "generate_agent" && lastJob.result
      ? (lastJob.result as AgentDraft)
      : null;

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
      // A successful expansion created a new resource version; refresh so it shows.
      if (job.status === "succeeded" && job.type === "expand_resource") {
        void dispatch(loadBuilderData());
      }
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

  async function handleSaveDraft() {
    if (!organizationId || !draft) {
      return;
    }
    setSavingDraft(true);
    setError(null);
    try {
      const pins: AgentPinInput[] = [];
      // Create new resources proposed by the AI (reuse an existing one if the
      // title already exists so we don't duplicate the catalog).
      for (const proposed of draft.resources ?? []) {
        if (!proposed?.title?.trim()) {
          continue;
        }
        const existing = resources.find((resource) => resource.title === proposed.title && resource.latest_version);
        if (existing?.latest_version) {
          pins.push({ resourceVersionId: existing.latest_version.id });
          continue;
        }
        const created = await createResource({
          organization: organizationId,
          resource_type: normalizeResourceType(proposed.type),
          title: proposed.title.trim(),
          description: "",
          body: proposed.body ?? "",
          schema: {}
        });
        if (created.latest_version) {
          pins.push({ resourceVersionId: created.latest_version.id });
        }
      }
      // Pin existing catalog resources the AI chose to reuse, matched by title.
      for (const pinTitle of draft.pins ?? []) {
        const existing = resources.find((resource) => resource.title === pinTitle && resource.latest_version);
        if (existing?.latest_version && !pins.some((pin) => pin.resourceVersionId === existing.latest_version!.id)) {
          pins.push({ resourceVersionId: existing.latest_version.id });
        }
      }

      await dispatch(
        createAgentThunk({
          organizationId,
          name: draft.title?.trim() || "Generated Agent",
          role: draft.role ?? "",
          instructions: draft.instructions ?? "",
          pins: pins.map((pin, index) => ({ ...pin, sortOrder: index })),
          canvas: { nodes: [], edges: [] },
          compilationSettings: {
            includeToolSchemas: true,
            export: { targets: ["claude", "agents"], canonical: "claude", referenceMode: true }
          }
        })
      ).unwrap();
      setLastJob(null);
      setIntent("");
      setSubmissionState("idle");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not save the draft.");
    } finally {
      setSavingDraft(false);
    }
  }

  return (
    <Box
      component="section"
      aria-label="AI authoring"
      sx={{ display: "grid", gridTemplateRows: "auto minmax(0, 1fr)", minHeight: 0, minWidth: 0, overflow: "hidden" }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", borderBottom: "1px solid #dbe3ef", minHeight: 48, px: 2 }}
      >
        <Typography component="h2" sx={{ flex: 1 }} variant="h2" noWrap>
          AI Authoring
        </Typography>
        <Chip color={statusColor} icon={<AutoAwesomeIcon />} label={statusLabel} size="small" variant="outlined" />
      </Stack>

      <Box sx={{ minHeight: 0, overflow: "auto", p: 2 }}>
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
          <Stack spacing={1.5}>
            <Box component="form" onSubmit={handleGenerateDraft}>
              <Stack spacing={1}>
                <TextField
                  fullWidth
                  label="Intent"
                  minRows={3}
                  multiline
                  onChange={(event) => setIntent(event.target.value)}
                  placeholder="A TypeScript review agent that enforces our DRY and SOLID standards and always asks for tests."
                  size="small"
                  value={intent}
                />
                <Button disabled={!canGenerateDraft} startIcon={<SendIcon />} type="submit" variant="contained">
                  Generate draft
                </Button>
              </Stack>
            </Box>

            {draft ? (
              <Box sx={{ border: "1px solid #dbe3ef", borderRadius: 1, p: 1.5 }}>
                <Typography sx={{ fontWeight: 700 }} variant="body2">
                  {draft.title || "Generated Agent"}
                </Typography>
                {draft.role ? (
                  <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="caption">
                    {draft.role}
                  </Typography>
                ) : null}
                {(draft.pins?.length ?? 0) + (draft.resources?.length ?? 0) > 0 ? (
                  <>
                    <Divider sx={{ my: 1 }} />
                    <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", gap: 0.5 }}>
                      {draft.pins?.map((pin) => <Chip key={`pin-${pin}`} label={pin} size="small" variant="outlined" />)}
                      {draft.resources?.map((resource, index) => (
                        <Chip
                          key={`new-${index}`}
                          color="primary"
                          label={`+ ${resource.title ?? "resource"}`}
                          size="small"
                          variant="outlined"
                        />
                      ))}
                    </Stack>
                  </>
                ) : null}
                <Button
                  disabled={savingDraft}
                  fullWidth
                  onClick={handleSaveDraft}
                  startIcon={<SaveIcon />}
                  sx={{ mt: 1.5 }}
                  variant="contained"
                >
                  {savingDraft ? "Saving…" : "Save as agent"}
                </Button>
              </Box>
            ) : null}
          </Stack>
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
              <Button disabled={!canExpandResource} startIcon={<AutoAwesomeIcon />} type="submit" variant="outlined">
                Create version
              </Button>
            </Stack>
          </Box>
        )}

        {error ? (
          <Typography color="error" sx={{ display: "block", mt: 1 }} variant="caption">
            {error}
          </Typography>
        ) : null}
      </Box>
    </Box>
  );
}
