// Redux store configuration for the Forge frontend.

import { configureStore } from "@reduxjs/toolkit";
import builderReducer from "@/store/builderSlice";

export const store = configureStore({
  reducer: {
    builder: builderReducer
  }
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
