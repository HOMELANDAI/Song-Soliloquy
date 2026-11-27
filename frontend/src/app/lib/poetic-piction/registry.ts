// Adapter over the ORIGINAL registry file (poetic-pictionary/format-system-v1.0).
// The JSON is imported verbatim and never rewritten; this module normalizes its
// real field names (name, guardrail, working_*_px, visual_system.*) for the UI.
import registryJson from '../../data/poetic-pictionary-format-system-v1.json';
import type {
  PoeticPictionCanvasId,
  PoeticPictionFormatId,
  PoeticPictionLayerId,
  PoeticPictionScopeId,
  PoeticPictionSequenceId,
  PoeticPictionTreatmentId,
} from './types';

type RawFormat = {
  id: PoeticPictionFormatId;
  code: string;
  name: string;
  family: 'analysis' | 'participation';
  tagline: string;
  editorial_question: string;
  default_scope: PoeticPictionScopeId;
  allowed_scopes: PoeticPictionScopeId[];
  default_sequence: PoeticPictionSequenceId;
  layout: string;
  primary_layers: PoeticPictionLayerId[];
  optional_layers: PoeticPictionLayerId[];
  visual_recipe: string;
  sequence_recipe: string[];
  guardrail: string;
};
type RawCanvas = { id: PoeticPictionCanvasId; ratio: string; working_width_px: number; working_height_px: number; composition_rule: string };
type RawLayer = { id: PoeticPictionLayerId; name: string; treatment: string; rule: string; color?: string; colors?: Record<string, string> };

export type RawRegistry = {
  schema_version: string;
  brand: { parent: string; series: string; series_tagline: string; shared_layout_language: string };
  formats: RawFormat[];
  scopes: Array<{ id: PoeticPictionScopeId; name: string; description: string }>;
  sequences: Array<{ id: PoeticPictionSequenceId; name: string; steps: string[]; credit_rule: string; note?: string }>;
  treatments: Array<{ id: PoeticPictionTreatmentId; name: string; rule: string }>;
  canvases: RawCanvas[];
  visual_system: {
    base_palette: { background: string; lyric_text: string; secondary_text: string };
    layers: RawLayer[];
    relationship_types: Array<{ id: string; label: string; mark: string }>;
    proposed_website_control_groups: Record<'Sound' | 'Meaning' | 'Connections', PoeticPictionLayerId[]>;
  };
  naming: { public_series_format: string; source_credit: string; episode_id_pattern: string; asset_filename_pattern: string };
};

export const RAW_REGISTRY = registryJson as unknown as RawRegistry;

export type RegistryFormat = RawFormat & { guardrails: string[] };
export type RegistryCanvas = { id: PoeticPictionCanvasId; label: string; ratio: string; width: number; height: number; compositionRule: string };

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const REGISTRY = {
  schemaVersion: RAW_REGISTRY.schema_version,
  /** Historical series value from the registry ("Poetic Pictionary"); display via brandDisplay(). */
  seriesName: RAW_REGISTRY.brand.series,
  seriesTagline: RAW_REGISTRY.brand.series_tagline,
  sharedLayoutLanguage: RAW_REGISTRY.brand.shared_layout_language,
  formats: RAW_REGISTRY.formats.map((f) => ({ ...f, guardrails: [f.guardrail] })) as RegistryFormat[],
  canvases: RAW_REGISTRY.canvases.map((c) => ({
    id: c.id, label: titleCase(c.id), ratio: c.ratio, width: c.working_width_px, height: c.working_height_px, compositionRule: c.composition_rule,
  })) as RegistryCanvas[],
  scopes: RAW_REGISTRY.scopes.map((s) => ({ id: s.id, label: s.name, description: s.description })),
  sequences: RAW_REGISTRY.sequences.map((s) => ({ id: s.id, label: s.name, description: s.steps.join(' → '), steps: s.steps, creditRule: s.credit_rule })),
  treatments: RAW_REGISTRY.treatments.map((t) => ({ id: t.id, label: t.name, rule: t.rule })),
  layers: RAW_REGISTRY.visual_system.layers,
  relationshipTypes: RAW_REGISTRY.visual_system.relationship_types,
  naming: RAW_REGISTRY.naming,
};

export const FORMATS = REGISTRY.formats;
export const CANVASES = REGISTRY.canvases;

export function getFormat(id: string): RegistryFormat | undefined {
  return FORMATS.find((f) => f.id === id);
}
export function getCanvas(id: string): RegistryCanvas {
  return CANVASES.find((c) => c.id === id) ?? CANVASES[0];
}
export function scopeAllowed(formatId: string, scopeId: string): boolean {
  return !!getFormat(formatId)?.allowed_scopes.includes(scopeId as PoeticPictionScopeId);
}
export function scopeLabel(id: string): string {
  return REGISTRY.scopes.find((s) => s.id === id)?.label ?? id;
}
export function layerLabel(id: string): string {
  return REGISTRY.layers.find((l) => l.id === id)?.name ?? id;
}

export const CONTROL_GROUPS = RAW_REGISTRY.visual_system.proposed_website_control_groups;

const layer = (id: PoeticPictionLayerId) => RAW_REGISTRY.visual_system.layers.find((l) => l.id === id);
const base = RAW_REGISTRY.visual_system.base_palette;

/** Board semantic palette — read from registry visual_system; stable across site skins. */
export const PP = {
  bg: base.background,
  lyric: base.lyric_text,
  secondary: base.secondary_text,
  figurative: layer('figurative-language')?.color ?? '#E9B85D',
  entendre: layer('entendres')?.color ?? '#B89CF4',
  connection: layer('connections')?.color ?? '#D8E0E5',
  rhyme: { ...(layer('sound')?.colors ?? {}) } as Record<string, string>,
};

export function rhymeColor(family: string): string {
  return PP.rhyme[family] ?? PP.connection;
}
