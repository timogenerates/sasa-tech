import { describe, expect, it } from "vitest";
import { extractLatestStatus, replaceLatestStatus } from "@/lib/sasa-parser";
import { buildSasaAssessment } from "@/lib/sasa-assessment";

describe("canonical status rendering", () => {
  it("replaces model-invented numbers while preserving the surrounding reply", () => {
    const generated = {
      categories: [{ name: "FOCUS", score: 99, trend: "up" as const, descriptor: "Guess" }],
      overall: 99,
      status: "OPTIMAL" as const,
      analysis: "Evidence-based prose.",
    };
    const content = `Before\n\`\`\`status\n${JSON.stringify(generated)}\n\`\`\`\nAfter`;
    const canonical = buildSasaAssessment({ messages: [{ role: "user", content: "Focus: 4/10" }] });
    const replaced = replaceLatestStatus(content, canonical);
    const extracted = extractLatestStatus(replaced);

    expect(replaced).toContain("Before");
    expect(replaced).toContain("After");
    expect(replaced).not.toContain('"score": 99');
    expect(extracted?.categories.find((category) => category.name === "MENTAL SHARPNESS")?.score).toBe(40);
    expect(extracted?.overall).toBe(canonical.overall);
  });
});
