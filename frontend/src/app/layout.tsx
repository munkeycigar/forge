// Root app shell for Forge's Next.js frontend.

import "@xyflow/react/dist/style.css";
import type { Metadata } from "next";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "Forge",
  description: "Visual builder for versioned AI agent manifests"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
