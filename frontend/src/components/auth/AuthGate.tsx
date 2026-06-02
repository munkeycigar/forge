"use client";

import { Box, CircularProgress } from "@mui/material";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loadCurrentUser } from "@/store/authSlice";
import type { AppDispatch, RootState } from "@/store/store";

export default function AuthGate({ children }: { children: ReactNode }) {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const status = useSelector((state: RootState) => state.auth.status);

  useEffect(() => {
    if (status === "unknown") {
      void dispatch(loadCurrentUser());
    }
  }, [dispatch, status]);

  useEffect(() => {
    if (status === "anonymous") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <Box sx={{ display: "grid", minHeight: "100vh", placeItems: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  return <>{children}</>;
}
