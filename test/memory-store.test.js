import test from "node:test";
import assert from "node:assert/strict";

import { characterConfigs } from "../demo/story/config.mjs";
import {
  appendRuntimeMemory,
  createRuntimeMemoryEntry,
  initializeRuntimeMemory,
  retrieveMemories
} from "../demo/story/memory-store.mjs";
import { cloneJson, getBeatForRound } from "../demo/story/helpers.mjs";

test("runtime story memory can be written and later retrieved", async () => {
  const character = cloneJson(characterConfigs.find((item) => item.shortName === "Maya"));
  const runtimePath = await initializeRuntimeMemory(`story-memory-test-${Date.now()}`);

  character.memoryRefs.refs.push({
    type: "episodic",
    uri: runtimePath.href,
    label: "Runtime story memory",
    scope: "session",
    priority: 0.99
  });

  const beat = getBeatForRound(2);
  const memory = createRuntimeMemoryEntry({
    character,
    scene: "An old theater remembers them before they can forget each other.",
    text: "You don't get to come back with a smile and call that courage.",
    beat,
    memories: [],
    evaluation: {
      events: [{ type: "deflection" }]
    }
  });

  await appendRuntimeMemory(runtimePath, memory);

  const retrieved = await retrieveMemories({
    character,
    scene: "An old theater remembers them before they can forget each other.",
    transcript: [{ speaker: "Maya", text: "You don't get to come back with a smile and call that courage." }],
    relativeBase: new URL("../demo/story/runtime.mjs", import.meta.url).href,
    strategy: "cut_with_humor",
    beatKey: beat.key
  });

  assert.ok(retrieved.some((entry) => entry.id === memory.id));
});
