// Song Soliloquy production roles → the creator's own scene names, per provider.
// Non-secret; persisted separately for each provider. Nothing is created or
// renamed in the broadcasting app unless the creator explicitly asks.

export const SCENE_ROLES = [
  { id: "starting-soon", defaultName: "SS - Starting Soon" },
  { id: "main-breakdown", defaultName: "SS - Main Breakdown" },
  { id: "lyrics-focus", defaultName: "SS - Lyrics Focus" },
  { id: "bar-anatomy", defaultName: "SS - Bar Anatomy" },
  { id: "hottest-bar", defaultName: "SS - Hottest Bar" },
  { id: "key-bars", defaultName: "SS - Key Bars" },
  { id: "poetic-piction", defaultName: "SS - Poetic Piction" },
  { id: "rhyme-map", defaultName: "SS - Rhyme Map" },
  { id: "meaning-layers", defaultName: "SS - Meaning Layers" },
  { id: "verse-atlas", defaultName: "SS - Verse Atlas" },
  { id: "the-hall", defaultName: "SS - The Hall" },
  { id: "viewer-discussion", defaultName: "SS - Viewer Discussion" },
  { id: "be-right-back", defaultName: "SS - Be Right Back" },
  { id: "ending-screen", defaultName: "SS - Ending Screen" },
] as const;

export type SceneRole = (typeof SCENE_ROLES)[number]["id"];
export type SceneMapping = Partial<Record<SceneRole, string>>;

export const SCENE_MAP_KEY = "song-soliloquy.broadcastSceneMap.v1";

type KV = Pick<Storage, "getItem" | "setItem">;
const kvOr = (kv?: KV) => kv ?? (typeof localStorage !== "undefined" ? localStorage : null);

export function readSceneMap(provider: string, kv?: KV): SceneMapping {
  try {
    const all = JSON.parse(kvOr(kv)?.getItem(SCENE_MAP_KEY) ?? "{}");
    return all?.[provider] ?? {};
  } catch {
    return {};
  }
}

export function writeSceneMap(provider: string, mapping: SceneMapping, kv?: KV) {
  let all: Record<string, SceneMapping> = {};
  try {
    all = JSON.parse(kvOr(kv)?.getItem(SCENE_MAP_KEY) ?? "{}") ?? {};
  } catch {
    all = {};
  }
  kvOr(kv)?.setItem(SCENE_MAP_KEY, JSON.stringify({ ...all, [provider]: mapping }));
}

/** Suggest mappings only where a scene with the exact default name already exists. */
export function suggestMapping(sceneNames: string[], current: SceneMapping): SceneMapping {
  const next: SceneMapping = { ...current };
  for (const r of SCENE_ROLES) if (!next[r.id] && sceneNames.includes(r.defaultName)) next[r.id] = r.defaultName;
  return next;
}

/** A mapping entry is valid only if the scene still exists in the provider. */
export function validMapping(mapping: SceneMapping, sceneNames: string[]): SceneMapping {
  const out: SceneMapping = {};
  for (const [k, v] of Object.entries(mapping)) if (v && sceneNames.includes(v)) out[k as SceneRole] = v;
  return out;
}
