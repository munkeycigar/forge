"use client";

import { Alert, Box, Button, Chip, Container, Paper, Stack, TextField, Typography } from "@mui/material";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loadCurrentUser, loginThunk } from "@/store/authSlice";
import type { AppDispatch, RootState } from "@/store/store";

export default function LoginPage() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const status = useSelector((state: RootState) => state.auth.status);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unknown") {
      void dispatch(loadCurrentUser());
    }
  }, [dispatch, status]);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/builder");
    }
  }, [status, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await dispatch(loginThunk({ username: username.trim(), password })).unwrap();
      router.replace("/builder");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Box sx={{ bgcolor: "background.default", display: "grid", minHeight: "100vh", placeItems: "center", p: 2 }}>
      <Container maxWidth="xs" disableGutters>
        <Paper sx={{ border: "1px solid #dbe3ef", p: 3 }} elevation={0}>
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography component="h1" variant="h1">
                Forge
              </Typography>
              <Chip color="secondary" label="Sign in" size="small" variant="outlined" />
            </Stack>
            <Typography color="text.secondary" variant="body2">
              Sign in to compose and export agents.
            </Typography>

            {error ? <Alert severity="error">{error}</Alert> : null}

            <Box component="form" onSubmit={handleSubmit}>
              <Stack spacing={2}>
                <TextField
                  autoComplete="username"
                  autoFocus
                  fullWidth
                  label="Username"
                  onChange={(event) => setUsername(event.target.value)}
                  size="small"
                  value={username}
                />
                <TextField
                  autoComplete="current-password"
                  fullWidth
                  label="Password"
                  onChange={(event) => setPassword(event.target.value)}
                  size="small"
                  type="password"
                  value={password}
                />
                <Button
                  disabled={submitting || !username.trim() || !password}
                  fullWidth
                  type="submit"
                  variant="contained"
                >
                  {submitting ? "Signing in…" : "Sign in"}
                </Button>
              </Stack>
            </Box>

            {process.env.NODE_ENV !== "production" ? (
              <Typography color="text.secondary" variant="caption">
                Local dev: the seeded account is <strong>forge</strong> / <strong>forge</strong> (run
                <code> seed_starter_library</code>).
              </Typography>
            ) : null}
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
