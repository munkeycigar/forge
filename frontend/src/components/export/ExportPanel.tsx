"use client";

import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import TerminalIcon from "@mui/icons-material/Terminal";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import { compileAgent, fetchExportTargets } from "@/lib/api/client";
import type { Agent, CompileResponse, ExportTargetInfo } from "@/lib/api/types";

const FALLBACK_TARGETS: ExportTargetInfo[] = [
  { key: "claude", label: "Claude Code (CLAUDE.md)", filename: "CLAUDE.md", description: "", family: "markdown_memory", supportsReference: true },
  { key: "agents", label: "Codex & ChatGPT (AGENTS.md)", filename: "AGENTS.md", description: "", family: "markdown_memory", supportsReference: true },
  { key: "cursor", label: "Cursor (.cursorrules)", filename: ".cursorrules", description: "", family: "rules", supportsReference: true },
  { key: "windsurf", label: "Windsurf (.windsurfrules)", filename: ".windsurfrules", description: "", family: "rules", supportsReference: true },
  { key: "gemini", label: "Gemini CLI (GEMINI.md)", filename: "GEMINI.md", description: "", family: "markdown_memory", supportsReference: true },
  { key: "copilot", label: "GitHub Copilot", filename: ".github/copilot-instructions.md", description: "", family: "markdown_memory", supportsReference: true },
  { key: "system", label: "Portable system prompt", filename: "system-prompt.md", description: "", family: "system_prompt", supportsReference: false }
];

function readExportSettings(agent: Agent | null): { targets: string[]; canonical: string; referenceMode: boolean } {
  const settings = (agent?.compilationSettings?.export ?? {}) as Record<string, unknown>;
  const targets = Array.isArray(settings.targets) ? (settings.targets as string[]) : ["claude", "agents"];
  const canonical = typeof settings.canonical === "string" ? settings.canonical : "claude";
  const referenceMode = Boolean(settings.referenceMode);
  return { targets, canonical, referenceMode };
}

function basename(filename: string): string {
  const parts = filename.split("/");
  return parts[parts.length - 1] || filename;
}

function download(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = basename(filename);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ExportPanel({ agent }: { agent: Agent | null }) {
  const [catalog, setCatalog] = useState<ExportTargetInfo[]>(FALLBACK_TARGETS);
  const [selected, setSelected] = useState<string[]>(["claude", "agents"]);
  const [canonical, setCanonical] = useState("claude");
  const [referenceMode, setReferenceMode] = useState(false);
  const [result, setResult] = useState<CompileResponse | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [compiling, setCompiling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchExportTargets()
      .then((response) => {
        if (active && response.targets?.length) {
          setCatalog(response.targets);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const settings = readExportSettings(agent);
    setSelected(settings.targets);
    setCanonical(settings.canonical);
    setReferenceMode(settings.referenceMode);
    setResult(null);
    setError(null);
    setActiveTab(0);
  }, [agent?.id]);

  const fileTargets = useMemo(() => catalog.filter((target) => target.supportsReference), [catalog]);

  function toggleTarget(key: string) {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
    );
  }

  async function handleCompile() {
    if (!agent || !selected.length) {
      return;
    }
    setCompiling(true);
    setError(null);
    try {
      const response = await compileAgent(agent.id, {
        targets: selected,
        canonical: referenceMode ? canonical : null,
        referenceMode
      });
      setResult(response);
      setActiveTab(0);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Compile failed.");
    } finally {
      setCompiling(false);
    }
  }

  function copy(text: string) {
    void navigator.clipboard?.writeText(text);
  }

  if (!agent) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", p: 3, textAlign: "center" }}>
        <Typography color="text.secondary" variant="body2">
          Select an agent to export its guidance to CLAUDE.md, AGENTS.md, and more.
        </Typography>
      </Box>
    );
  }

  const activeArtifact = result?.artifacts?.[activeTab] ?? null;

  return (
    <Box sx={{ display: "grid", gridTemplateRows: "auto minmax(0, 1fr)", minHeight: 0, overflow: "hidden" }}>
      <Box sx={{ borderBottom: "1px solid #dbe3ef", px: 2, py: 1.25 }}>
        <Typography component="h2" variant="h2">
          Export
        </Typography>
      </Box>
      <Box sx={{ minHeight: 0, overflow: "auto", p: 2 }}>
        <Stack spacing={1.5}>
          <Typography color="text.secondary" variant="caption">
            Choose which AI agents these rules are for. Forge compiles the manifest into each one&apos;s config file.
          </Typography>
          <Box>
            {catalog.map((target) => (
              <FormControlLabel
                key={target.key}
                control={
                  <Checkbox checked={selected.includes(target.key)} onChange={() => toggleTarget(target.key)} size="small" />
                }
                label={
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Typography variant="body2">{target.label}</Typography>
                    <Chip label={target.filename} size="small" variant="outlined" />
                  </Stack>
                }
                sx={{ display: "flex", mr: 0 }}
              />
            ))}
          </Box>

          <Divider />

          <FormControlLabel
            control={<Switch checked={referenceMode} onChange={(e) => setReferenceMode(e.target.checked)} size="small" />}
            label="Single source of truth"
          />
          {referenceMode ? (
            <>
              <Typography color="text.secondary" variant="caption">
                Keep one canonical file authoritative; the others just point to it (e.g. AGENTS.md references CLAUDE.md).
              </Typography>
              <TextField
                label="Canonical file"
                onChange={(event) => setCanonical(event.target.value)}
                select
                size="small"
                value={canonical}
              >
                {fileTargets.map((target) => (
                  <MenuItem key={target.key} value={target.key}>
                    {target.filename}
                  </MenuItem>
                ))}
              </TextField>
            </>
          ) : null}

          <Button
            disabled={compiling || !selected.length}
            onClick={handleCompile}
            startIcon={<TerminalIcon />}
            variant="contained"
          >
            {compiling ? "Compiling…" : "Compile & export"}
          </Button>
          {error ? (
            <Typography color="error" variant="caption">
              {error}
            </Typography>
          ) : null}

          {result?.artifacts?.length ? (
            <Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                <Typography sx={{ flex: 1, fontSize: "0.75rem", fontWeight: 700 }}>
                  {result.artifacts.length} file{result.artifacts.length === 1 ? "" : "s"}
                </Typography>
                <Button
                  onClick={() => copy(result.artifacts.map((a) => `# ${a.filename}\n\n${a.content}`).join("\n\n"))}
                  size="small"
                  startIcon={<ContentCopyIcon fontSize="small" />}
                >
                  Copy all
                </Button>
              </Stack>
              <Tabs
                onChange={(_, value: number) => setActiveTab(value)}
                scrollButtons="auto"
                value={Math.min(activeTab, result.artifacts.length - 1)}
                variant="scrollable"
              >
                {result.artifacts.map((artifact) => (
                  <Tab key={artifact.target} label={artifact.filename} sx={{ minHeight: 40, textTransform: "none" }} />
                ))}
              </Tabs>
              {activeArtifact ? (
                <Box sx={{ mt: 1 }}>
                  <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                    <Button
                      onClick={() => copy(activeArtifact.content)}
                      size="small"
                      startIcon={<ContentCopyIcon fontSize="small" />}
                      variant="outlined"
                    >
                      Copy
                    </Button>
                    <Button
                      onClick={() => download(activeArtifact.filename, activeArtifact.content)}
                      size="small"
                      startIcon={<DownloadIcon fontSize="small" />}
                      variant="outlined"
                    >
                      Download
                    </Button>
                  </Stack>
                  <Box
                    component="pre"
                    sx={{
                      bgcolor: "#0f172a",
                      borderRadius: 1,
                      color: "#e2e8f0",
                      fontSize: "0.75rem",
                      m: 0,
                      maxHeight: 320,
                      overflow: "auto",
                      p: 1.5,
                      whiteSpace: "pre-wrap"
                    }}
                  >
                    {activeArtifact.content}
                  </Box>
                </Box>
              ) : null}
            </Box>
          ) : null}
        </Stack>
      </Box>
    </Box>
  );
}
