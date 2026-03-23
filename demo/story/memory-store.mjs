import { mkdir, readFile, writeFile } from "node:fs/promises";

const memoryCache = new Map();
const runtimeMemoryDir = new URL("./memory/runtime/", import.meta.url);

export async function loadMemoryRef(uri, relativeBase = import.meta.url) {
  const resolved = new URL(uri, relativeBase);
  const cacheKey = resolved.href;

  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  const raw = await readFile(resolved, "utf8");
  const parsed = JSON.parse(raw);
  memoryCache.set(cacheKey, parsed);
  return parsed;
}

export async function initializeRuntimeMemory(sessionId) {
  await mkdir(runtimeMemoryDir, { recursive: true });
  const runtimePath = new URL(`${sessionId}.json`, runtimeMemoryDir);
  await writeFile(runtimePath, "[]\n", "utf8");
  memoryCache.delete(runtimePath.href);
  return runtimePath;
}

export async function appendRuntimeMemory(runtimePath, memoryEntry) {
  const current = await loadMemoryRef(runtimePath.href, import.meta.url);
  const next = [...current, memoryEntry];
  await writeFile(runtimePath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  memoryCache.set(runtimePath.href, next);
}

function strategyBonus(memoryType, strategy) {
  const bonuses = {
    cut_with_humor: { private_regret: 0.15, rupture: 0.3, shared_moment: 0.1 },
    risk_honesty: { private_motive: 0.25, personal_history: 0.2, shared_moment: 0.15 },
    tell_the_truth: { private_regret: 0.3, rupture: 0.15, personal_history: 0.2 },
    duck_with_charm: { interruption: 0.2, rupture: 0.1 },
    reach_for_repair: { shared_moment: 0.25, personal_history: 0.15 },
    hold_the_line: { rupture: 0.2, backstory: 0.15 }
  };
  return bonuses[strategy]?.[memoryType] ?? 0;
}

function scoreMemory(memory, { character, scene, transcript, strategy, beatKey }) {
  const haystack = [
    scene.toLowerCase(),
    character.displayName.toLowerCase(),
    character.shortName.toLowerCase(),
    ...transcript.slice(-2).map((turn) => turn.text.toLowerCase())
  ].join(" ");

  let score = Number(memory.priority ?? 0);
  const memoryType = memory.memory_type ?? "backstory";
  for (const tag of memory.tags ?? []) {
    if (haystack.includes(String(tag).toLowerCase())) {
      score += 0.2;
    }
  }
  if ((memory.tags ?? []).includes(beatKey)) {
    score += 0.15;
  }
  return score + strategyBonus(memoryType, strategy);
}

export async function retrieveMemories({ character, scene, transcript, strategy = "", beatKey = "", relativeBase }) {
  const loaded = [];
  for (const ref of character.memoryRefs?.refs ?? []) {
    if (!ref.uri) continue;
    const entries = await loadMemoryRef(ref.uri, relativeBase);
    loaded.push(...entries);
  }

  return loaded
    .map((memory) => ({
      ...memory,
      _score: scoreMemory(memory, { character, scene, transcript, strategy, beatKey })
    }))
    .sort((left, right) => right._score - left._score)
    .slice(0, 3);
}

export function createRuntimeMemoryEntry({ character, scene, text, beat, memories, evaluation }) {
  const summary = text.length > 220 ? `${text.slice(0, 217)}...` : text;
  const memoryType =
    evaluation?.events?.some((event) => event.type === "confession")
      ? "shared_moment"
      : evaluation?.events?.some((event) => event.type === "deflection")
        ? "rupture"
        : "scene_event";

  return {
    "id": `${character.shortName.toLowerCase()}_${beat.key}_${Date.now()}`,
    "summary": `${character.displayName} in ${beat.title}: ${summary}`,
    "memory_type": memoryType,
    "tags": [character.shortName.toLowerCase(), "runtime", beat.key, "scene"],
    "priority": 0.78,
    "source_title": "Runtime story memory",
    "source_url": "local://runtime-memory",
    "referenced_memories": memories.map((memory) => memory.id)
  };
}

export function createSceneBeatMemoryEntry({ scene, text, beat }) {
  return {
    "id": `beat_${beat.key}_${Date.now()}`,
    "summary": `Scene beat for "${scene}": ${text}`,
    "memory_type": "scene_prompt",
    "tags": ["scene_beat", beat.key, "runtime"],
    "priority": 0.7,
    "source_title": "Runtime scene beat",
    "source_url": "local://runtime-memory"
  };
}

export function createAmbientMemoryEntry({ text, beat }) {
  return {
    "id": `ambient_${beat.key}_${Date.now()}`,
    "summary": `Ambient interruption during ${beat.title}: ${text}`,
    "memory_type": "interruption",
    "tags": ["ambient", beat.key, "runtime"],
    "priority": 0.66,
    "source_title": "Runtime ambient beat",
    "source_url": "local://runtime-memory"
  };
}
