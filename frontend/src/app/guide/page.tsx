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
    title: "Portable compile output",
    body: "Compiling resolves pinned versions into a deterministic, portable system prompt for your runtime."
  }
];

const limitations = [
  "Creating and editing resources is API-backed but not yet wired into the builder UI.",
  "Manifest save, resource pinning, and compile preview are not yet interactive in the UI.",
  "Upgrade rows can be displayed, but automatic fetch and apply actions are still follow-on UI work."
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
              Start with a clear role and concise instructions, then attach the skill, ruleset, and tool-schema
              versions the agent should use. Review the manifest in the builder side panel, keep pins intentional, and
              compile when you need a portable system prompt.
            </Typography>
          </Box>

          <Box component="section">
            <Typography component="h2" variant="h2" sx={{ mb: 1.5 }}>
              AI authoring
            </Typography>
            <Typography color="text.secondary">
              Use <strong>Generate draft</strong> to turn intent into a draft agent manifest, or expand a resource to
              propose a richer next version. AI output is validated before it becomes a draft or immutable resource
              version, and it still needs your review.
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
