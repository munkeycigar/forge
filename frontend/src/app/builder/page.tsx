// Builder route entry point.

import AuthGate from "@/components/auth/AuthGate";
import ForgeShell from "@/components/layout/ForgeShell";

export default function BuilderPage() {
  return (
    <AuthGate>
      <ForgeShell />
    </AuthGate>
  );
}
