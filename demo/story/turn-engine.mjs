import { ambientConfig, sceneGuideConfig } from "./config.mjs";
import { countKeywordHits, getOtherCharacterName, STORY_BEATS } from "./helpers.mjs";

export function getBeatForRound(round) {
  return STORY_BEATS[Math.min(round - 1, STORY_BEATS.length - 1)];
}

export function diffState(previousState, nextState) {
  const diffs = [];
  for (const section of ["emotions", "modifiers"]) {
    const previous = previousState?.[section] ?? {};
    const next = nextState?.[section] ?? {};
    const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
    for (const key of keys) {
      const before = Number(previous[key] ?? 0);
      const after = Number(next[key] ?? 0);
      const delta = after - before;
      if (Math.abs(delta) >= 0.01) {
        diffs.push(`${section}.${key}=${delta >= 0 ? "+" : ""}${delta.toFixed(2)}`);
      }
    }
  }
  if (previousState?.context?.strategy !== nextState?.context?.strategy) {
    diffs.push(`context.strategy=${String(nextState?.context?.strategy ?? "unknown")}`);
  }
  if (previousState?.context?.beat !== nextState?.context?.beat) {
    diffs.push(`context.beat=${String(nextState?.context?.beat ?? "unknown")}`);
  }
  return diffs;
}

export function evaluateSceneBeat({ text, beat }) {
  return {
    events: [
      {
        type: "scene_prompt",
        actor: sceneGuideConfig.displayName,
        target: "characters",
        beat: beat.key,
        intensity: Math.max(1, countKeywordHits(text, ["still", "dark", "old", "remember", "quiet"]))
      }
    ],
    score: { scenePressure: countKeywordHits(text, ["still", "quiet", "dark", "cost"]) }
  };
}

export function evaluateCharacterTurn({ character, text, transcript, beat }) {
  const other = getOtherCharacterName(character);
  const lower = text.toLowerCase();
  const confessionHits = countKeywordHits(lower, ["sorry", "truth", "miss", "love", "scared", "stayed", "left"]);
  const deflectionHits = countKeywordHits(lower, ["joke", "funny", "whatever", "come on"]) + countKeywordHits(lower, ["don't do that", "not now"]);
  const callbackHits = countKeywordHits(lower, ["remember", "theater", "booth", "screen", "summer", "promise"]);
  const connectionHits = countKeywordHits(lower, ["we", "us", "together", "home"]);

  const events = [
    {
      type: "character_turn",
      actor: character.displayName,
      target: other,
      beat: beat.key,
      intensity: Math.max(1, confessionHits + deflectionHits + callbackHits)
    }
  ];

  if (deflectionHits > 0) {
    events.push({ type: "deflection", actor: character.displayName, target: other, beat: beat.key, intensity: deflectionHits });
  }
  if (confessionHits > 1) {
    events.push({ type: "confession", actor: character.displayName, target: other, beat: beat.key, intensity: confessionHits });
  }
  if (callbackHits > 0) {
    events.push({ type: "shared_memory_callback", actor: character.displayName, target: other, beat: beat.key, intensity: callbackHits });
  }
  if (connectionHits > 0) {
    events.push({ type: "reach_for_connection", actor: character.displayName, target: other, beat: beat.key, intensity: connectionHits });
  }

  return {
    events,
    score: {
      vulnerability: confessionHits,
      deflection: deflectionHits,
      nostalgia: callbackHits,
      connection: connectionHits
    }
  };
}

export function evaluateAmbientBeat({ text, beat, lastSpeaker }) {
  return {
    events: [
      {
        type: "ambient_interruption",
        actor: ambientConfig.displayName,
        target: lastSpeaker,
        beat: beat.key,
        intensity: Math.max(1, countKeywordHits(text, ["buzzes", "flickers", "rain", "trembles", "hollow"]))
      }
    ],
    score: {
      disruption: countKeywordHits(text, ["buzzes", "flickers", "rain", "trembles", "hollow"])
    }
  };
}
