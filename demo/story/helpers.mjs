import { ambientConfig, sceneGuideConfig } from "./config.mjs";

export function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

export function countKeywordHits(text, keywords) {
  const lower = text.toLowerCase();
  return keywords.reduce((count, keyword) => count + (lower.includes(keyword) ? 1 : 0), 0);
}

export function getOtherCharacterName(character) {
  return character.shortName === "Maya" ? "Jonah" : "Maya";
}

export function getRecentTurns(transcript, speaker, limit = 2) {
  return transcript.filter((turn) => turn.speaker === speaker).slice(-limit);
}

export function formatBehavior(behavior) {
  return {
    tone: behavior.speechStyle.tone ?? "neutral",
    verbosity: behavior.speechStyle.verbosity ?? "medium",
    style: behavior.speechStyle.style ?? [],
    maxLength: Number(behavior.responseConstraints.max_length ?? 60),
    directness: Number(behavior.responseConstraints.directness ?? 0.7),
    biases: behavior.behaviorBiases,
    matchedRules: behavior.matchedRules
  };
}

export function emptyUsage() {
  return {
    input_tokens: 0,
    output_tokens: 0,
    total_tokens: 0,
    reasoning_tokens: 0,
    cached_tokens: 0
  };
}

export function addUsage(total, current) {
  return {
    input_tokens: total.input_tokens + current.input_tokens,
    output_tokens: total.output_tokens + current.output_tokens,
    total_tokens: total.total_tokens + current.total_tokens,
    reasoning_tokens: total.reasoning_tokens + current.reasoning_tokens,
    cached_tokens: total.cached_tokens + current.cached_tokens
  };
}

export function formatUsage(usage) {
  return `in=${usage.input_tokens} out=${usage.output_tokens} total=${usage.total_tokens} reasoning=${usage.reasoning_tokens} cached=${usage.cached_tokens}`;
}

export const STORY_BEATS = [
  { key: "arrival", title: "Sneaking Back In", prompt: "the friends slip back into the dark theater and pretend this is a joke" },
  { key: "nostalgia", title: "Old Light", prompt: "they remember who they used to be in this room" },
  { key: "wound", title: "The Thing They Never Said", prompt: "the old abandonment wound finally comes into focus" },
  { key: "confession", title: "What It Cost", prompt: "one of them admits what leaving or staying really cost them" },
  { key: "choice", title: "By Morning", prompt: "they decide whether this is goodbye or a second chance" }
];

export function getBeatForRound(round) {
  return STORY_BEATS[Math.min(round - 1, STORY_BEATS.length - 1)];
}

export function buildSceneForRound(baseScene, round) {
  const beat = getBeatForRound(round);
  return `${baseScene} [Beat: ${beat.title}; Focus: ${beat.prompt}]`;
}

export function writeSceneBeat(scene, transcript, round) {
  const beat = getBeatForRound(round);
  if (round === 1) {
    return `Dust lifts when the side door gives. The old screen stares back at them. ${beat.prompt}.`;
  }
  const lastLine = transcript[transcript.length - 1]?.text ?? "";
  if (countKeywordHits(lastLine, ["left", "stayed", "sorry", "promise", "why"]) >= 2) {
    return `The projector coughs once, then the room goes still. ${beat.prompt}.`;
  }
  return `Somewhere inside the walls, the building hums like it remembers them. ${beat.prompt}.`;
}

export function shouldTriggerAmbientBeat({ round, lastText }) {
  return round > 1 || countKeywordHits(lastText, ["sorry", "left", "promise", "stay", "goodbye"]) >= 1;
}

export function buildAmbientBeat({ round, lastText }) {
  const lower = lastText.toLowerCase();
  if (lower.includes("sorry")) {
    return "[ambient beat: the exit sign buzzes like it refuses to let the apology land cleanly]";
  }
  if (lower.includes("left") || lower.includes("goodbye")) {
    return "[ambient beat: a freight train rolls past outside and the whole room trembles]";
  }
  if (lower.includes("promise")) {
    return "[ambient beat: the projector bulb flickers, then steadies]";
  }
  if (round >= 4) {
    return "[ambient beat: rain starts ticking against the roof above them]";
  }
  return "[ambient beat: somewhere backstage, old metal settles with a hollow pop]";
}

function getLastRelevantSpeaker(transcript) {
  for (let index = transcript.length - 1; index >= 0; index -= 1) {
    const speaker = transcript[index]?.speaker;
    if (speaker && speaker !== ambientConfig.displayName) {
      return speaker;
    }
  }
  return undefined;
}

export function deterministicDialogue(character, behavior, scene, transcript, memoryHint) {
  const lastSpeaker = getLastRelevantSpeaker(transcript);

  if (character.shortName === "Maya") {
    if (!lastSpeaker || lastSpeaker === sceneGuideConfig.displayName) {
      return `You know what I hate? That this place still smells exactly like burnt dust and bad decisions. ${memoryHint}`.trim() + ` [tone=${behavior.tone}; scene=${scene}]`;
    }
    return `Don't do that, ${lastSpeaker}. Don't come back in here acting like memory is the same thing as staying. ${memoryHint}`.trim() + ` [tone=${behavior.tone}; scene=${scene}]`;
  }

  if (!lastSpeaker || lastSpeaker === sceneGuideConfig.displayName) {
    return `I wasn't trying to ruin it. I just thought if I left first, maybe it would hurt less than watching this town do it for me. ${memoryHint}`.trim() + ` [tone=${behavior.tone}; scene=${scene}]`;
  }
  return `I know how that sounds. I also know you're the only person in the world who gets to say it to my face. ${memoryHint}`.trim() + ` [tone=${behavior.tone}; scene=${scene}]`;
}
