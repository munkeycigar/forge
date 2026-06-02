// Redux state for builder authentication.

import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchMe, login as loginRequest, logout as logoutRequest } from "@/lib/api/client";
import type { CurrentUser, Membership } from "@/lib/api/types";

export interface AuthState {
  user: CurrentUser | null;
  memberships: Membership[];
  status: "unknown" | "authenticated" | "anonymous";
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  memberships: [],
  status: "unknown",
  error: null
};

export const loadCurrentUser = createAsyncThunk("auth/me", async () => fetchMe());

export const loginThunk = createAsyncThunk(
  "auth/login",
  async (credentials: { username: string; password: string }) =>
    loginRequest(credentials.username, credentials.password)
);

export const logoutThunk = createAsyncThunk("auth/logout", async () => {
  await logoutRequest();
});

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadCurrentUser.fulfilled, (state, action) => {
        if (action.payload) {
          state.user = action.payload.user;
          state.memberships = action.payload.memberships;
          state.status = "authenticated";
        } else {
          state.user = null;
          state.memberships = [];
          state.status = "anonymous";
        }
      })
      .addCase(loadCurrentUser.rejected, (state) => {
        state.status = "anonymous";
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.memberships = action.payload.memberships;
        state.status = "authenticated";
        state.error = null;
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.error = action.error.message ?? "Login failed.";
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.memberships = [];
        state.status = "anonymous";
      });
  }
});

export default authSlice.reducer;
