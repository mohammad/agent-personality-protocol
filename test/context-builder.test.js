import test from "node:test";
import assert from "node:assert/strict";

import { characterConfigs, ambientConfig, sceneGuideConfig } from "../demo/story/config.mjs";
import { buildContext } from "../demo/story/context-builder.mjs";
import { cloneJson, getBeatForRound } from "../demo/story/helpers.mjs";

function makeRuntimeCharacter(shortName) {
  const character = characterConfigs.find((item) => item.shortName === shortName);
  return {
    ...cloneJson(character),
    baseState: cloneJson(character.state)
  };
}

test("context builder pushes Maya toward sharper defense under emotional pressure", () => {
  const maya = makeRuntimeCharacter("Maya");
  const transcript = [
    { speaker: sceneGuideConfig.displayName, text: "The room goes still around them.", memoryHint: "" },
    { speaker: "Jonah", text: "I left because I was scared and I knew it would break your heart.", memoryHint: "" },
    { speaker: ambientConfig.displayName, text: "[ambient beat: the projector bulb flickers, then steadies]", memoryHint: "" }
  ];

  const result = buildContext({
    character: maya,
    transcript,
    round: 3,
    recentEvents: [
      { actor: "Jonah", target: "Maya", intensity: 3, type: "confession" }
    ],
    scoreHistory: { Maya: { vulnerability: 0 }, Jonah: { vulnerability: 3 } },
    beat: getBeatForRound(3)
  });

  assert.ok(result.state.emotions.resentment > maya.baseState.emotions.resentment);
  assert.equal(result.state.context.beat, "wound");
});

test("context builder increases Jonah guilt and pushes him toward truth telling", () => {
  const jonah = makeRuntimeCharacter("Jonah");
  const transcript = [
    { speaker: "Maya", text: "You left and called it bravery because that sounded prettier than fear.", memoryHint: "" }
  ];

  const result = buildContext({
    character: jonah,
    transcript,
    round: 4,
    recentEvents: [
      { actor: "Maya", target: "Jonah", intensity: 4, type: "direct_emotional_hit" }
    ],
    scoreHistory: { Jonah: { connection: 2 } },
    beat: getBeatForRound(4)
  });

  assert.ok(result.state.emotions.guilt > jonah.baseState.emotions.guilt);
  assert.equal(result.state.context.beat, "confession");
});
