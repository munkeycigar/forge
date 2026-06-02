"use client";

import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import {
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  IconButton,
  Stack,
  Tooltip,
  Typography
} from "@mui/material";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { applyUpgradesThunk, fetchUpgradesThunk } from "@/store/builderSlice";
import type { ResourceType, UpgradeRow, UUID } from "@/lib/api/types";
import type { AppDispatch } from "@/store/store";

const resourceTypeLabels: Record<ResourceType, string> = {
  skill: "Skill",
  ruleset: "Ruleset",
  tool: "Tool"
};

export default function UpgradePanel({ agentId, upgrades }: { agentId: UUID | null; upgrades: UpgradeRow[] }) {
  const dispatch = useDispatch<AppDispatch>();
  const [expandedPinId, setExpandedPinId] = useState<UUID | null>(null);
  const [busy, setBusy] = useState(false);
  const hasUpgrades = upgrades.length > 0;

  async function checkForUpgrades() {
    if (!agentId) {
      return;
    }
    setBusy(true);
    try {
      await dispatch(fetchUpgradesThunk(agentId)).unwrap();
    } finally {
      setBusy(false);
    }
  }

  async function applyUpgrade(rows: UpgradeRow[]) {
    if (!agentId || !rows.length) {
      return;
    }
    setBusy(true);
    try {
      await dispatch(
        applyUpgradesThunk({
          agentId,
          upgrades: rows.map((row) => ({ pinId: row.pinId, targetVersionId: row.latestVersionId }))
        })
      ).unwrap();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box
      component="section"
      aria-label="Upgrade status"
      sx={{ bgcolor: "background.paper", minHeight: 0, minWidth: 0, overflow: "auto", p: 2 }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", minHeight: 28 }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="h2" variant="h2" noWrap>
            Upgrades
          </Typography>
        </Box>
        <Chip
          color={hasUpgrades ? "warning" : "success"}
          icon={hasUpgrades ? <WarningAmberIcon /> : <CheckCircleOutlineIcon />}
          label={hasUpgrades ? `${upgrades.length} outdated` : "Current"}
          size="small"
          variant="outlined"
        />
        <Tooltip title="Check for upgrades">
          <span>
            <IconButton aria-label="Check for upgrades" disabled={!agentId || busy} onClick={checkForUpgrades} size="small">
              <RefreshIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>

      <Divider sx={{ my: 1.5 }} />

      {hasUpgrades ? (
        <Button
          disabled={busy}
          fullWidth
          onClick={() => applyUpgrade(upgrades)}
          size="small"
          sx={{ mb: 1.5 }}
          variant="contained"
        >
          Upgrade all to latest
        </Button>
      ) : null}

      {hasUpgrades ? (
        <Stack spacing={1}>
          {upgrades.map((upgrade) => {
            const isExpanded = expandedPinId === upgrade.pinId;
            const diffId = `upgrade-diff-${upgrade.pinId}`;

            return (
              <Box
                key={upgrade.pinId}
                sx={{
                  border: "1px solid #dbe3ef",
                  borderRadius: 1,
                  minWidth: 0,
                  p: 1.25
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography noWrap sx={{ fontSize: "0.875rem", fontWeight: 700 }}>
                      {upgrade.resourceName}
                    </Typography>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexWrap: "wrap", mt: 0.5 }}>
                      <Chip label={resourceTypeLabels[upgrade.resourceType]} size="small" variant="outlined" />
                      <Typography color="text.secondary" variant="caption">
                        v{upgrade.diff.fromVersion} to v{upgrade.diff.toVersion}
                      </Typography>
                    </Stack>
                  </Box>

                  <Tooltip title={isExpanded ? "Hide diff" : "Preview diff"}>
                    <IconButton
                      aria-controls={diffId}
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? "Hide diff preview" : "Preview diff"}
                      onClick={() => setExpandedPinId(isExpanded ? null : upgrade.pinId)}
                      size="small"
                    >
                      {isExpanded ? <ExpandMoreIcon fontSize="small" /> : <CompareArrowsIcon fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                  <Button disabled={busy} onClick={() => applyUpgrade([upgrade])} size="small" variant="outlined">
                    Upgrade
                  </Button>
                </Stack>

                <Typography color="text.secondary" sx={{ display: "block", mt: 1 }} variant="caption">
                  {upgrade.diff.summary}
                </Typography>

                <Collapse id={diffId} in={isExpanded} timeout="auto" unmountOnExit>
                  <Box
                    component="pre"
                    sx={{
                      bgcolor: "#0f172a",
                      borderRadius: 1,
                      color: "#e2e8f0",
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                      fontSize: "0.75rem",
                      lineHeight: 1.6,
                      maxHeight: 220,
                      mt: 1,
                      overflow: "auto",
                      p: 1.25,
                      whiteSpace: "pre-wrap"
                    }}
                  >
                    {upgrade.diff.unifiedDiff}
                  </Box>
                </Collapse>
              </Box>
            );
          })}
        </Stack>
      ) : (
        <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
          <CheckCircleOutlineIcon color="success" fontSize="small" />
          <Typography color="text.secondary" variant="body2">
            All pinned versions are current.
          </Typography>
        </Stack>
      )}
    </Box>
  );
}
