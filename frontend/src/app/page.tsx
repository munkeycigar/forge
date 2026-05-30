// Redirect the app root to the builder workspace.

import { redirect } from "next/navigation";

export default function HomePage() {
  redirect("/builder");
}
