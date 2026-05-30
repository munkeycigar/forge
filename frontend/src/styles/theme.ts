// MUI theme for the Forge builder interface.

import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#2563eb" },
    secondary: { main: "#0f766e" },
    background: {
      default: "#f8fafc",
      paper: "#ffffff"
    },
    text: {
      primary: "#111827",
      secondary: "#4b5563"
    }
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    button: {
      fontWeight: 600,
      textTransform: "none"
    },
    h1: {
      fontSize: "1.25rem",
      fontWeight: 700,
      letterSpacing: 0
    },
    h2: {
      fontSize: "1rem",
      fontWeight: 700,
      letterSpacing: 0
    }
  },
  components: {
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none"
        }
      }
    }
  }
});
