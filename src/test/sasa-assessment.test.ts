import { describe, expect, it } from "vitest";
import { buildSasaAssessment, ASSESSMENT_VERSION } from "@/lib/sasa-assessment";
import type { SasaStatus } from "@/lib/sasa-prompt";

const dailyLog = `Daily log:
- Sleep: 7.5h, quality 8/10
- Physical: gym and a long walk
- Nutrition / hydration: protein and hydrated
- Focus: 8/10
- Stress: 2/10 (source: manageable workload)
- Social energy: 7/10
- Win: finished my project
- Loss: none
- Mood: calm

Please update my status window.`;

describe("evidence-based SASA assessment", () => {
  it("returns identical output for identical history", () => {
    const input = { messages: [{ role: "user" as const, content: dailyLog, createdAt: "2026-01-01T00:00:00Z" }] };
    expect(buildSasaAssessment(input)).toEqual(buildSasaAssessment(input));
  });

  it("uses direct daily-log values and reverses stress so higher is better", () => {
    const result = buildSasaAssessment({ messages: [{ role: "user", content: dailyLog }] });
    expect(result.categories.find((category) => category.name === "MENTAL SHARPNESS")?.score).toBe(80);
    expect(result.categories.find((category) => category.name === "STRESS RESILIENCE")?.score).toBe(80);
    expect(result.categories.find((category) => category.name === "RECOVERY STATUS")?.score).toBe(80);
    expect(result.assessmentVersion).toBe(ASSESSMENT_VERSION);
  });

  it("does not let assistant-generated claims become evidence", () => {
    const userOnly = buildSasaAssessment({ messages: [{ role: "user", content: "Focus: 6/10" }] });
    const withAssistant = buildSasaAssessment({
      messages: [
        { role: "user", content: "Focus: 6/10" },
        { role: "assistant", content: "Your focus is 100/100 and every other stat is perfect." },
      ],
    });
    expect(withAssistant).toEqual(userOnly);
  });

  it("preserves a calibrated reading exactly when no user evidence changed", () => {
    const messages = [{ role: "user" as const, content: dailyLog }];
    const first = buildSasaAssessment({ messages });
    const second = buildSasaAssessment({
      messages: [...messages, { role: "assistant" as const, content: "A different random interpretation." }],
      previous: first,
    });
    expect(second).toEqual(first);
  });

  it("does not drift a category when a new message contains no evidence for it", () => {
    const first = buildSasaAssessment({ messages: [{ role: "user", content: "Focus: 6/10" }] });
    const second = buildSasaAssessment({
      messages: [
        { role: "user", content: "Focus: 6/10" },
        { role: "user", content: "I bought a blue notebook today." },
      ],
      previous: first,
    });
    expect(second.categories.find((category) => category.name === "MENTAL SHARPNESS")?.score)
      .toBe(first.categories.find((category) => category.name === "MENTAL SHARPNESS")?.score);
  });

  it("limits a calibrated category's movement when new evidence arrives", () => {
    const first = buildSasaAssessment({ messages: [{ role: "user", content: "Focus: 5/10" }] });
    const second = buildSasaAssessment({
      messages: [
        { role: "user", content: "Focus: 5/10" },
        { role: "user", content: "Focus: 10/10. Focus: 10/10. Focus: 10/10." },
      ],
      previous: first,
    });
    const before = first.categories.find((category) => category.name === "MENTAL SHARPNESS")?.score ?? 0;
    const after = second.categories.find((category) => category.name === "MENTAL SHARPNESS")?.score ?? 0;
    expect(after).toBeGreaterThan(before);
    expect(after - before).toBeLessThanOrEqual(12);
  });

  it("does not inherit uncalibrated model-invented scores", () => {
    const legacy: SasaStatus = {
      categories: [{ name: "FOCUS", score: 99, trend: "up", descriptor: "Random model guess" }],
      overall: 99,
      status: "OPTIMAL",
      analysis: "Old reading",
    };
    const result = buildSasaAssessment({ messages: [{ role: "user", content: "Focus: 4/10" }], previous: legacy });
    expect(result.categories.find((category) => category.name === "MENTAL SHARPNESS")?.score).toBe(40);
    expect(result.overall).not.toBe(99);
  });
});
