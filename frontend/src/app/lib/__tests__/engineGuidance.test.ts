import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEEP_DIVE_ENGINE_V2_BYTES,
  DEEP_DIVE_ENGINE_V2_MARKDOWN,
  DEEP_DIVE_ENGINE_V2_SHA256,
} from "../../../../supabase/functions/song-soliloquy-analyze/deepDiveEngineV2.ts";
import {
  DEEP_DIVE_GUIDANCE,
  withDeepDiveGuidance,
} from "../../../../supabase/functions/song-soliloquy-analyze/engineGuidance.ts";
import { ADVANCED_WORDPLAY_GUIDANCE } from "../../../../supabase/functions/song-soliloquy-analyze/advancedWordplayGuidance.ts";
import { DIAGNOSTICS_SYSTEM_PROMPT } from "../../../../supabase/functions/song-soliloquy-analyze/diagnosticsPrompt.ts";
import { engineVersionAtLeast } from "../songSoliloquyEngine";

// Vitest runs from the project root (jsdom's import.meta.url is not a file URL).
const FN_DIR = resolve(process.cwd(), "supabase/functions/song-soliloquy-analyze");
const read = (name: string) => readFileSync(resolve(FN_DIR, name));

// The V2.0 master exactly as supplied (deep-dive-engine-v2.md, 25 November 2026).
const SUPPLIED_SHA256 = "35133f25ced84d9823c25aaa1e0e29f3b982b5ecd32e1911eaf9cc67a38f9066";

describe("Deep Dive V2.0 embed", () => {
  it("keeps the canonical Markdown master byte-identical to the supplied file", () => {
    const bytes = read("deep-dive-engine-v2.md");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(SUPPLIED_SHA256);
    expect(bytes.length).toBe(DEEP_DIVE_ENGINE_V2_BYTES);
  });

  it("bundles the exact master text in the Edge Function module", () => {
    expect(DEEP_DIVE_ENGINE_V2_MARKDOWN).toBe(read("deep-dive-engine-v2.md").toString("utf8"));
    expect(DEEP_DIVE_ENGINE_V2_SHA256).toBe(SUPPLIED_SHA256);
    expect(DEEP_DIVE_GUIDANCE.sha256).toBe(SUPPLIED_SHA256);
  });

  it("builds the general-analysis prompt: contract first, verbatim master, JSON reminder last", () => {
    const prompt = withDeepDiveGuidance("BASE CONTRACT", "general_analysis");
    expect(prompt.startsWith("BASE CONTRACT\n")).toBe(true);
    expect(prompt).toContain(DEEP_DIVE_ENGINE_V2_MARKDOWN);
    expect(prompt).toContain("song-soliloquy/v1.1");
    expect(prompt).toContain("Rubric: Wordplay N/20");
    expect(prompt.trimEnd().endsWith("the backend restores those canonical fields.")).toBe(true);
    expect(prompt).not.toContain("second-pass language-device audit");
  });

  it("builds the language-audit prompt with §4.2 rules and no hottest-bar mapping", () => {
    const prompt = withDeepDiveGuidance("AUDIT CONTRACT", "language_audit");
    expect(prompt.startsWith("AUDIT CONTRACT\n")).toBe(true);
    expect(prompt).toContain(DEEP_DIVE_ENGINE_V2_MARKDOWN);
    expect(prompt).toContain("second-pass language-device audit");
    expect(prompt).not.toContain("Rubric: Wordplay N/20");
  });

  it("sends the guided prompts on both passes and reports the guidance in health", () => {
    const src = read("index.ts").toString("utf8");
    expect(src).toContain('const ENGINE_VERSION = "song-soliloquy-engine/1.3.0"');
    expect(src).toContain("MODEL_GENERATION_SCHEMA, GENERAL_SYSTEM_PROMPT, 32000");
    expect(src).toContain("LANGUAGE_AUDIT_SCHEMA, LANGUAGE_AUDIT_SYSTEM_PROMPT, 22000");
    expect(src).toContain("analysis_guidance: DEEP_DIVE_GUIDANCE");
    expect(src).not.toMatch(/SCHEMA, (MASTER_INSTRUCTIONS|LANGUAGE_AUDIT_INSTRUCTIONS), \d/);
  });
});

describe("engineVersionAtLeast", () => {
  const MIN = "song-soliloquy-engine/1.1.1";
  it("accepts the minimum and newer versions of the same engine", () => {
    expect(engineVersionAtLeast("song-soliloquy-engine/1.1.1", MIN)).toBe(true);
    expect(engineVersionAtLeast("song-soliloquy-engine/1.2.0", MIN)).toBe(true);
    expect(engineVersionAtLeast("song-soliloquy-engine/1.10.0", "song-soliloquy-engine/1.9.9")).toBe(true);
  });
  it("rejects older, foreign, or missing versions", () => {
    expect(engineVersionAtLeast("song-soliloquy-engine/1.1.0", MIN)).toBe(false);
    expect(engineVersionAtLeast("other-engine/2.0.0", MIN)).toBe(false);
    expect(engineVersionAtLeast(null, MIN)).toBe(false);
    expect(engineVersionAtLeast("garbage", MIN)).toBe(false);
  });
});

describe("advanced wordplay guidance", () => {
  it("uses the same recognition rules in both song passes and scoped diagnostics", () => {
    expect(withDeepDiveGuidance("existing instructions", "general_analysis")).toContain(ADVANCED_WORDPLAY_GUIDANCE);
    expect(withDeepDiveGuidance("existing instructions", "language_audit")).toContain(ADVANCED_WORDPLAY_GUIDANCE);
    expect(DIAGNOSTICS_SYSTEM_PROMPT).toContain(ADVANCED_WORDPLAY_GUIDANCE);
  });
});
