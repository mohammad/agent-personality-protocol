import { ambientConfig, sceneGuideConfig } from "./config.mjs";
import {
  clamp01,
  cloneJson,
  countKeywordHits,
  getOtherCharacterName,
  getRecentTurns
} from "./helpers.mjs";

export function buildContext({ character, transcript, round, recentEvents, scoreHistory, beat }) {
  const baseState = cloneJson(character.baseState);
  const recentSelf = getRecentTurns(transcript, character.displayName, 2);
  const recentOther = getRecentTurns(transcript, getOtherCharacterName(character), 2);
  const lastTurn = transcript[transcript.length - 1];
  const lastOtherTurn = recentOther[recentOther.length - 1];
  const emotionalPressure = recentOther.reduce((total, turn) => {
    return total + countKeywordHits(turn.text, ["left", "stayed", "sorry", "promise", "goodbye", "why"]);
  }, 0);
  const tenderness = recentSelf.reduce((total, turn) => {
    return total + countKeywordHits(turn.text, ["remember", "miss", "love", "home", "stay"]);
  }, 0);
  const gotDirectlyHit =
    typeof lastTurn?.text === "string" &&
    lastTurn.speaker !== character.displayName &&
    countKeywordHits(lastTurn.text, [character.shortName.toLowerCase(), "you"]) > 0;
  const scenePressure = transcript
    .slice(-4)
    .filter((turn) => turn.speaker === sceneGuideConfig.displayName)
    .reduce((total, turn) => total + countKeywordHits(turn.text, ["still", "cost", "goodbye", "remember", "focus"]), 0);
  const roomNoise = transcript
    .slice(-4)
    .filter((turn) => turn.speaker === ambientConfig.displayName)
    .reduce((total, turn) => total + countKeywordHits(turn.text, ["buzzes", "flickers", "trembles", "rain", "hollow"]), 0);

  const eventPressure = recentEvents
    .filter((event) => event.target === character.displayName)
    .reduce((total, event) => total + Number(event.intensity ?? 0), 0);
  const eventMomentum = recentEvents
    .filter((event) => event.actor === character.displayName)
    .reduce((total, event) => total + Number(event.intensity ?? 0), 0);
  const latestScore = scoreHistory[character.displayName] ?? {};

  if (character.shortName === "Maya") {
    baseState.emotions.longing = clamp01(baseState.emotions.longing + tenderness * 0.03 + roomNoise * 0.02);
    baseState.emotions.resentment = clamp01(baseState.emotions.resentment + emotionalPressure * 0.04 + eventPressure * 0.02);
    baseState.emotions.hope = clamp01(baseState.emotions.hope + (latestScore.vulnerability ?? 0) * 0.03 - emotionalPressure * 0.01);
    baseState.modifiers.restraint = clamp01(baseState.modifiers.restraint - emotionalPressure * 0.02 - roomNoise * 0.01);
    baseState.modifiers.impulsivity = clamp01(baseState.modifiers.impulsivity + scenePressure * 0.02 + (gotDirectlyHit ? 0.04 : 0));
    baseState.context.strategy =
      baseState.emotions.resentment > 0.72
        ? "cut_with_humor"
        : baseState.emotions.hope > 0.6
          ? "risk_honesty"
          : "hold_the_line";
  } else {
    baseState.emotions.guilt = clamp01(baseState.emotions.guilt + emotionalPressure * 0.03 + eventPressure * 0.02);
    baseState.emotions.hope = clamp01(baseState.emotions.hope + tenderness * 0.02 + (latestScore.connection ?? 0) * 0.04);
    baseState.emotions.fear = clamp01(baseState.emotions.fear + scenePressure * 0.02 + (gotDirectlyHit ? 0.05 : 0));
    baseState.modifiers.restraint = clamp01(baseState.modifiers.restraint - scenePressure * 0.01 - emotionalPressure * 0.01);
    baseState.modifiers.impulsivity = clamp01(baseState.modifiers.impulsivity + eventMomentum * 0.01 + roomNoise * 0.01);
    baseState.context.strategy =
      baseState.emotions.guilt > 0.78
        ? "tell_the_truth"
        : baseState.emotions.fear > 0.6
          ? "duck_with_charm"
          : "reach_for_repair";
  }

  baseState.context.beat = beat.key;
  baseState.context.beat_title = beat.title;
  baseState.context.beat_focus = beat.prompt;

  const notes = [
    `beat=${beat.key}`,
    `strategy=${baseState.context.strategy}`,
    `emotional_pressure=${emotionalPressure}`,
    `tenderness=${tenderness}`,
    `scene_pressure=${scenePressure}`,
    `room_noise=${roomNoise}`,
    `event_pressure=${eventPressure}`,
    `event_momentum=${eventMomentum}`
  ];

  if (lastOtherTurn) {
    notes.push(`last_other=${lastOtherTurn.speaker}`);
  }

  return {
    state: baseState,
    notes
  };
}
