"use client";

import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { createResourceVersionThunk } from "@/store/builderSlice";
import type { Resource } from "@/lib/api/types";
import type { AppDispatch } from "@/store/store";

interface ResourcePreviewDialogProps {
  resource: Resource | null;
  onClose: () => void;
}

export default function ResourcePreviewDialog({ resource, onClose }: ResourcePreviewDialogProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [body, setBody] = useState("");
  const [changeSummary, setChangeSummary] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBody(resource?.latest_version?.body ?? "");
    setChangeSummary("");
    setError(null);
  }, [resource?.id, resource?.latest_version?.id]);

  const isTool = resource?.resource_type === "tool";
  const versionNumber = resource?.latest_version?.version_number ?? 0;
  const dirty = resource ? body !== (resource.latest_version?.body ?? "") : false;

  async function handleSaveVersion() {
    if (!resource || !dirty) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await dispatch(
        createResourceVersionThunk({
          resourceId: resource.id,
          input: { body, schema: resource.latest_version?.schema ?? {}, change_summary: changeSummary || "Manual edit" }
        })
      ).unwrap();
      onClose();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not save a new version.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={Boolean(resource)} onClose={onClose} fullWidth maxWidth="sm">
      {resource ? (
        <>
          <DialogTitle sx={{ pb: 0.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography sx={{ flex: 1, fontWeight: 700 }} noWrap>
                {resource.title}
              </Typography>
              <Chip label={resource.resource_type} size="small" variant="outlined" />
              <Chip label={`v${versionNumber}`} size="small" />
            </Stack>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {resource.description ? (
                <Typography color="text.secondary" variant="body2">
                  {resource.description}
                </Typography>
              ) : null}
              {error ? (
                <Typography color="error" variant="caption">
                  {error}
                </Typography>
              ) : null}
              <TextField
                label="Content"
                minRows={8}
                multiline
                onChange={(event) => setBody(event.target.value)}
                value={body}
              />
              {isTool && resource.latest_version?.schema ? (
                <Box>
                  <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, mb: 0.5 }}>Parameter schema</Typography>
                  <Box
                    component="pre"
                    sx={{
                      bgcolor: "#f1f5f9",
                      borderRadius: 1,
                      fontSize: "0.75rem",
                      m: 0,
                      overflow: "auto",
                      p: 1.5
                    }}
                  >
                    {JSON.stringify(resource.latest_version.schema, null, 2)}
                  </Box>
                </Box>
              ) : null}
              {dirty ? (
                <TextField
                  label="Change summary"
                  onChange={(event) => setChangeSummary(event.target.value)}
                  placeholder="What changed in this version?"
                  size="small"
                  value={changeSummary}
                />
              ) : null}
              <Typography color="text.secondary" variant="caption">
                Editing creates a new immutable version. Agents keep their pinned version until you upgrade them.
              </Typography>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button disabled={saving} onClick={onClose}>
              Close
            </Button>
            <Button disabled={!dirty || saving} onClick={handleSaveVersion} variant="contained">
              {saving ? "Saving…" : "Save as new version"}
            </Button>
          </DialogActions>
        </>
      ) : null}
    </Dialog>
  );
}
