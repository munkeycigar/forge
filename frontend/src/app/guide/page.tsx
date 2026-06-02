// Static in-app guide for Forge users.

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import {
  Box,
  Button,
  Chip,
  Container,
  Divider,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography
} from "@mui/material";
import type { Metadata } from "next";
import NextLink from "next/link";
import React from "react";

export const metadata: Metadata = {
  title: "How to use Forge",
  description: "A concise guide to composing versioned Forge agent manifests"
};

const concepts = [
  {
    title: "Versioned resources",
    body: "Skills, rulesets, and tools are versioned resources. Tools describe schemas only; Forge does not call them."
  },
  {
    title: "Pinned agents",
    body: "Agents pin exact resource versions so a manifest stays reproducible until you choose to upgrade it."
  },
  {
    title: "Immutable edits",
    body: "Editing a resource creates a new immutable version. Existing agents keep their current pins."
  },
  {
    title: "Export to any agent",
    body: "Compile a manifest into the config file each AI agent reads — CLAUDE.md, AGENTS.md, .cursorrules, Gemini, Copilot — or a portable system prompt for any runtime."
  }
];

const limitations = [
  "Forge stores and compiles tool schemas but never executes agents or calls tools.",
  "Sign-in, sign-up, and team-invite screens are still follow-on work; local development uses a seeded session.",
  "Newer resource versions never change an agent until you apply the upgrade explicitly."
];

export default function GuidePage() {
  return (
    <Box sx={{ bgcolor: "background.default", minHeight: "100vh", py: { xs: 3, md: 5 } }}>
      <Container maxWidth="md">
        <Stack spacing={4}>
          <Stack spacing={2}>
            <Button
              component={NextLink}
              href="/builder"
              startIcon={<ArrowBackIcon fontSize="small" />}
              sx={{ alignSelf: "flex-start" }}
              variant="text"
            >
              Back to builder
            </Button>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
              <Typography component="h1" variant="h1" sx={{ fontSize: { xs: "2rem", md: "2.5rem" } }}>
                How to use Forge
              </Typography>
              <Chip color="secondary" label="Builder guide" size="small" variant="outlined" />
            </Stack>
            <Typography color="text.secondary" sx={{ fontSize: "1.05rem", maxWidth: 720 }}>
              Forge is a builder, not a runtime. It helps teams assemble versioned agent manifests and compile them
              into portable prompts; your orchestration layer is what runs the agent and invokes tools.
            </Typography>
          </Stack>

          <Divider />

          <Box component="section">
            <Typography component="h2" variant="h2" sx={{ mb: 1.5 }}>
              Core concepts
            </Typography>
            <List disablePadding>
              {concepts.map((concept) => (
                <ListItem key={concept.title} disableGutters sx={{ alignItems: "flex-start", py: 1 }}>
                  <ListItemText primary={concept.title} secondary={concept.body} />
                </ListItem>
              ))}
            </List>
          </Box>

          <Box component="section">
            <Typography component="h2" variant="h2" sx={{ mb: 1.5 }}>
              Compose an agent
            </Typography>
            <Typography color="text.secondary">
              Use <strong>New Agent</strong>, then give it a clear role and concise instructions in the Editor tab.
              Add coding standards and skills from the library as pinned resources, reorder them, and Save. Seed a
              starter library of rulesets like DRY, SOLID, and Redux Toolkit patterns to compose from immediately.
            </Typography>
          </Box>

          <Box component="section">
            <Typography component="h2" variant="h2" sx={{ mb: 1.5 }}>
              AI authoring
            </Typography>
            <Typography color="text.secondary">
              Use <strong>Generate draft</strong> to turn intent into a draft agent manifest that reuses your existing
              resources, then <strong>Save as agent</strong> to make it real. Expand a resource to propose a richer next
              version. AI output is validated before it becomes a draft or immutable resource version.
            </Typography>
          </Box>

          <Box component="section">
            <Typography component="h2" variant="h2" sx={{ mb: 1.5 }}>
              Export to any agent
            </Typography>
            <Typography color="text.secondary">
              In the Export tab, choose which AI agents the rules are for and compile. Forge produces each one&apos;s
              config file — CLAUDE.md for Claude Code, AGENTS.md for Codex and ChatGPT, .cursorrules, .windsurfrules,
              GEMINI.md, and Copilot instructions — plus a portable system prompt. Turn on single-source-of-truth to
              keep one canonical file authoritative while the others just reference it, then copy or download each file.
            </Typography>
          </Box>

          <Box component="section">
            <Typography component="h2" variant="h2" sx={{ mb: 1.5 }}>
              Assisted upgrades
            </Typography>
            <Typography color="text.secondary">
              When a pinned resource has a newer version, Forge can show a vX-to-vY diff so you can decide whether to
              move that specific pin forward. Upgrades are explicit; newer resource versions never silently change an
              agent.
            </Typography>
          </Box>

          <Box component="section">
            <Typography component="h2" variant="h2" sx={{ mb: 1.5 }}>
              Current limitations
            </Typography>
            <List dense disablePadding>
              {limitations.map((item) => (
                <ListItem key={item} disableGutters sx={{ py: 0.5 }}>
                  <ListItemText secondary={item} />
                </ListItem>
              ))}
            </List>
          </Box>
        </Stack>
      </Container>
    </Box>
  );
}
