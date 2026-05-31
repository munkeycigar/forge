import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GuidePage from "./page";

describe("guide page", () => {
  it("renders the concise Forge usage guide and builder navigation", () => {
    const html = renderToStaticMarkup(<GuidePage />);

    expect(html).toContain("How to use Forge");
    expect(html).toContain("builder, not a runtime");
    expect(html).toContain("versioned resources");
    expect(html).toContain("immutable version");
    expect(html).toContain("portable system prompt");
    expect(html).toContain("Generate draft");
    expect(html).toContain("Assisted upgrades");
    expect(html).toContain("Current limitations");
    expect(html).toContain('href="/builder"');
    expect(html).toContain("Back to builder");
  });
});
