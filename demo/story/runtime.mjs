import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import { evaluateApp } from "../../dist/index.js";
import { ambientConfig, characterConfigs, DEFAULT_MODEL, DEFAULT_SCENE, sceneGuideConfig } from "./config.mjs";
import { buildContext } from "./context-builder.mjs";
import {
  addUsage,
  buildAmbientBeat,
  buildSceneForRound,
  cloneJson,
  deterministicDialogue,
  emptyUsage,
  formatBehavior,
  formatUsage,
  shouldTriggerAmbientBeat,
  writeSceneBeat
} from "./helpers.mjs";
import {
  appendRuntimeMemory,
  createAmbientMemoryEntry,
  createRuntimeMemoryEntry,
  createSceneBeatMemoryEntry,
  initializeRuntimeMemory,
  retrieveMemories
} from "./memory-store.mjs";
import { callCharacterOpenAI, callSceneGuideOpenAI } from "./openai-client.mjs";
import { diffState, evaluateAmbientBeat, evaluateCharacterTurn, evaluateSceneBeat, getBeatForRound } from "./turn-engine.mjs";

export function parseArgs(argv) {
  const options = {
    rounds: 4,
    dryRun: false,
    scene: DEFAULT_SCENE,
    model: DEFAULT_MODEL,
    sessionId: `scene-${Date.now()}`
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (arg === "--rounds") {
      options.rounds = Number(argv[index + 1] ?? 4);
      index += 1;
      continue;
    }
    if (arg === "--scene") {
      options.scene = argv[index + 1] ?? DEFAULT_SCENE;
      index += 1;
      continue;
    }
    if (arg === "--model") {
      options.model = argv[index + 1] ?? DEFAULT_MODEL;
      index += 1;
      continue;
    }
    if (arg === "--session-id") {
      options.sessionId = argv[index + 1] ?? options.sessionId;
      index += 1;
    }
  }

  return options;
}

async function requestApiKey() {
  const rl = createInterface({ input, output });
  try {
    const key = await rl.question("Enter your OpenAI API key (or press Enter to cancel): ");
    return key.trim();
  } finally {
    rl.close();
  }
}

export async function runStoryCli(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const transcript = [];
  const eventLog = [];
  const scoreHistory = {};
  let totalUsage = emptyUsage();
  const runtimeMemoryPath = await initializeRuntimeMemory(options.sessionId);
  const runtimeCharacters = characterConfigs.map((character) => ({
    ...cloneJson(character),
    baseState: cloneJson(character.state)
  }));

  for (const character of runtimeCharacters) {
    character.memoryRefs.refs.push({
      type: "episodic",
      uri: runtimeMemoryPath.href,
      label: `Runtime memory for ${options.sessionId}`,
      scope: "session",
      priority: 0.88
    });
  }

  let apiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (!options.dryRun && !apiKey) {
    apiKey = await requestApiKey();
    if (!apiKey) {
      console.error("No API key provided. Exiting.");
      process.exitCode = 1;
      return;
    }
  }

  console.log("APP story scene terminal demo");
  console.log("Two old friends stumble through one last night in their boarded-up movie theater.");
  console.log("Mode:", options.dryRun ? "dry-run (deterministic fallback)" : `OpenAI (${options.model})`);
  console.log(`Scene: ${options.scene}`);
  console.log(`Session memory: ${runtimeMemoryPath.pathname}`);
  console.log("");

  for (let round = 1; round <= options.rounds; round += 1) {
    const beat = getBeatForRound(round);
    const roundScene = buildSceneForRound(options.scene, round);
    console.log(`Beat ${round}: ${beat.title}`);

    let beatText;
    let beatUsage = emptyUsage();
    if (options.dryRun) {
      beatText = writeSceneBeat(options.scene, transcript, round);
    } else {
      const result = await callSceneGuideOpenAI({
        apiKey,
        model: options.model,
        scene: roundScene,
        transcript,
        beat
      });
      beatText = result.text;
      beatUsage = result.usage;
      totalUsage = addUsage(totalUsage, beatUsage);
    }

    transcript.push({ speaker: sceneGuideConfig.displayName, text: beatText, memoryHint: "" });
    eventLog.push(...evaluateSceneBeat({ text: beatText, beat }).events.map((event) => ({ ...event, metadata: {} })));
    await appendRuntimeMemory(runtimeMemoryPath, createSceneBeatMemoryEntry({ scene: roundScene, text: beatText, beat }));

    console.log(`${sceneGuideConfig.displayName}: ${beatText}`);
    if (!options.dryRun) {
      console.log(`  tokens ${formatUsage(beatUsage)}`);
    }

    for (const character of runtimeCharacters) {
      const builtContext = buildContext({
        character,
        transcript,
        round,
        recentEvents: eventLog.slice(-10),
        scoreHistory,
        beat
      });
      const previousState = character.lastState ?? character.baseState;
      const behavior = formatBehavior(
        evaluateApp({
          profile: character.profile,
          state: builtContext.state,
          policy: character.policy
        })
      );

      let text;
      let usage = emptyUsage();
      let memories = [];

      if (options.dryRun) {
        memories = await retrieveMemories({
          character,
          scene: roundScene,
          transcript,
          strategy: builtContext.state.context.strategy,
          beatKey: beat.key,
          relativeBase: import.meta.url
        });
        const memoryHint = memories[0] ? `(${memories[0].summary.split(".")[0].toLowerCase()})` : "";
        text = deterministicDialogue(character, behavior, roundScene, transcript, memoryHint);
      } else {
        const result = await callCharacterOpenAI({
          apiKey,
          model: options.model,
          scene: roundScene,
          character,
          state: builtContext.state,
          contextNotes: builtContext.notes,
          behavior,
          transcript,
          relativeBase: import.meta.url,
          strategy: builtContext.state.context.strategy,
          beatKey: beat.key
        });
        text = result.text;
        memories = result.memories;
        usage = result.usage;
        totalUsage = addUsage(totalUsage, usage);
      }

      transcript.push({ speaker: character.displayName, text, memoryHint: memories[0]?.summary ?? "" });
      const evaluation = evaluateCharacterTurn({ character, text, transcript, beat });
      eventLog.push(...evaluation.events.map((event) => ({ ...event, metadata: evaluation.score })));
      scoreHistory[character.displayName] = evaluation.score;
      character.lastState = builtContext.state;
      const stateDiffs = diffState(previousState, builtContext.state);

      await appendRuntimeMemory(
        runtimeMemoryPath,
        createRuntimeMemoryEntry({
          character,
          scene: roundScene,
          text,
          beat,
          memories,
          evaluation
        })
      );

      console.log(`${character.displayName}: ${text}`);
      console.log(`  APP tone=${behavior.tone} | verbosity=${behavior.verbosity} | rules=${behavior.matchedRules.join(", ") || "none"}`);
      console.log(`  state ${builtContext.notes.join(" | ")}`);
      console.log(`  state_diff ${stateDiffs.join(" | ") || "none"}`);
      console.log(`  score ${Object.entries(evaluation.score).map(([key, value]) => `${key}=${value}`).join(" | ")}`);
      console.log(`  events ${evaluation.events.map((event) => event.type).join(", ")}`);
      if (memories.length > 0) {
        console.log(`  memories ${memories.map((memory) => `${memory.id}:${memory.memory_type}`).join(", ")}`);
      }
      if (!options.dryRun) {
        console.log(`  tokens ${formatUsage(usage)}`);
      }

      if (shouldTriggerAmbientBeat({ round, lastText: text })) {
        const ambientText = buildAmbientBeat({ round, lastText: text });
        transcript.push({ speaker: ambientConfig.displayName, text: ambientText, memoryHint: "" });
        const ambientEvaluation = evaluateAmbientBeat({ text: ambientText, beat, lastSpeaker: character.displayName });
        eventLog.push(...ambientEvaluation.events.map((event) => ({ ...event, metadata: ambientEvaluation.score })));
        await appendRuntimeMemory(runtimeMemoryPath, createAmbientMemoryEntry({ text: ambientText, beat }));
        console.log(`${ambientConfig.displayName}: ${ambientText}`);
        console.log(`  events ${ambientEvaluation.events.map((event) => event.type).join(", ")}`);
      }
    }

    console.log("");
  }

  if (!options.dryRun) {
    console.log("Token summary");
    console.log(`  ${formatUsage(totalUsage)}`);
  }
}
