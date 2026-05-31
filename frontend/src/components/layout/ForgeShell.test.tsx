import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ForgeShellHeader } from "./ForgeShell";

describe("ForgeShellHeader", () => {
  it("links to the in-app guide from the builder header", () => {
    const html = renderToStaticMarkup(
      <ForgeShellHeader agentsCount={2} error={null} resourcesCount={3} status="idle" upgradesCount={0} />
    );

    expect(html).toContain('href="/guide"');
    expect(html).toContain("Help");
    expect(html).toContain("3 resources");
    expect(html).toContain("2 agents");
  });
});
