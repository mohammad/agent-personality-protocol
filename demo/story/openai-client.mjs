import { sceneGuideConfig } from "./config.mjs";
import { retrieveMemories } from "./memory-store.mjs";

function extractResponseText(json) {
  if (typeof json.output_text === "string" && json.output_text.trim()) {
    return json.output_text.trim();
  }
  if (!Array.isArray(json.output)) return "";
  const parts = [];
  for (const item of json.output) {
    if (!item || item.type !== "message" || !Array.isArray(item.content)) continue;
    for (const contentPart of item.content) {
      if (contentPart?.type === "output_text" && typeof contentPart.text === "string") {
        parts.push(contentPart.text);
      }
    }
  }
  return parts.join("\n").trim();
}

function parseUsage(json) {
  return {
    input_tokens: Number(json.usage?.input_tokens ?? 0),
    output_tokens: Number(json.usage?.output_tokens ?? 0),
    total_tokens: Number(json.usage?.total_tokens ?? 0),
    reasoning_tokens: Number(json.usage?.output_tokens_details?.reasoning_tokens ?? 0),
    cached_tokens: Number(json.usage?.input_tokens_details?.cached_tokens ?? 0)
  };
}

async function postResponses({ apiKey, model, instruction, transcriptText }) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      input: [
        { role: "system", content: instruction },
        { role: "user", content: `Scene so far:\n${transcriptText}` }
      ],
      text: { format: { type: "text" } }
    })
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${body}`);
  }
  const json = await response.json();
  return { text: extractResponseText(json), usage: parseUsage(json), json };
}

export async function callCharacterOpenAI({
  apiKey,
  model,
  scene,
  character,
  state,
  contextNotes,
  behavior,
  transcript,
  relativeBase,
  strategy = "",
  beatKey = ""
}) {
  const transcriptText =
    transcript.length === 0
      ? "No prior scene dialogue."
      : transcript.map((turn) => `${turn.speaker}: ${turn.text}`).join("\n");

  const memories = await retrieveMemories({
    character,
    scene,
    transcript,
    strategy,
    beatKey,
    relativeBase
  });

  const memoryText =
    memories.length === 0
      ? "No retrieved memories."
      : memories.map((memory, index) => `${index + 1}. ${memory.summary}`).join("\n");

  const instruction = [
    "You are generating one line of movie dialogue for a grounded emotional drama scene.",
    `Speaker: ${character.displayName}.`,
    `Persona: ${character.publicPersona}`,
    `Voice guide: ${character.voiceGuide.join(" ")}`,
    "This is original fictional dialogue.",
    "Do not sound like an assistant, therapist, or essay writer.",
    "Keep it playable for actors.",
    "One line only.",
    `Scene: ${scene}`,
    `Derived APP tone: ${behavior.tone}`,
    `Derived APP verbosity: ${behavior.verbosity}`,
    `Derived APP styles: ${behavior.style.join(", ") || "none"}`,
    `Derived APP directness: ${behavior.directness}`,
    `Derived APP max length target: ${behavior.maxLength} words`,
    `Current APP state: ${JSON.stringify(state)}`,
    `Current strategy: ${strategy || String(state.context?.strategy ?? "unknown")}`,
    `Current beat: ${beatKey || String(state.context?.beat ?? "unknown")}`,
    `Context notes: ${contextNotes.join(", ")}`,
    `Retrieved memories:\n${memoryText}`,
    "React to the other person if there is prior dialogue.",
    "Use subtext where possible.",
    "Do not end with a speech."
  ].join("\n");

  const result = await postResponses({ apiKey, model, instruction, transcriptText });
  if (!result.text) {
    throw new Error(`OpenAI API returned an empty response. Status=${result.json.status ?? "unknown"}`);
  }
  return { text: result.text, memories, usage: result.usage };
}

export async function callSceneGuideOpenAI({ apiKey, model, scene, transcript, beat }) {
  const transcriptText =
    transcript.length === 0 ? "No prior scene dialogue." : transcript.map((turn) => `${turn.speaker}: ${turn.text}`).join("\n");

  const instruction = [
    "You are generating one brief cinematic scene beat for a movie dialogue demo.",
    `Speaker: ${sceneGuideConfig.displayName}.`,
    `Persona: ${sceneGuideConfig.publicPersona}`,
    `Voice guide: ${sceneGuideConfig.voiceGuide.join(" ")}`,
    `Scene premise: ${scene}`,
    `Current beat: ${beat.title}`,
    `Beat focus: ${beat.prompt}`,
    "Keep it visual, brief, and playable.",
    "Do not explain the emotions in prose."
  ].join("\n");

  const result = await postResponses({ apiKey, model, instruction, transcriptText });
  if (!result.text) {
    throw new Error(`OpenAI API returned an empty scene beat. Status=${result.json.status ?? "unknown"}`);
  }
  return { text: result.text, usage: result.usage };
}
