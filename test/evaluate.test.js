import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { evaluateApp, evaluateSessionDocument, validateSession } from "../dist/index.js";

async function readJson(path) {
  const raw = await readFile(new URL(path, import.meta.url), "utf8");
  return JSON.parse(raw);
}

test("session example validates", async () => {
  const session = await readJson("../examples/session.example.json");
  const result = validateSession(session);

  assert.equal(result.ok, true);
});

test("evaluation merges profile, default effect, and matching rules", async () => {
  const profile = await readJson("../examples/profile.example.json");
  const state = await readJson("../examples/state.example.json");
  const policy = await readJson("../examples/policy.example.json");

  const result = evaluateApp({ profile, state, policy });

  assert.deepEqual(result.speechStyle, {
    tone: "taunting",
    verbosity: "short",
    style: ["sarcastic", "focused"]
  });

  assert.deepEqual(result.behaviorBiases, {
    aggression: 1.2,
    bluffing: 1.4,
    revenge: 1.2
  });

  assert.deepEqual(result.responseConstraints, {
    directness: 0.8
  });

  assert.deepEqual(result.matchedRules, [
    "High ego sharpens taunting tone",
    "High stakes reduce playful speech",
    "Urgency amplifies bluffing"
  ]);
});

test("session evaluator uses the bundled document", async () => {
  const session = await readJson("../examples/session.example.json");
  const result = evaluateSessionDocument(session);

  assert.equal(result.speechStyle.verbosity, "short");
  assert.equal(result.speechStyle.tone, "taunting");
  assert.equal(result.behaviorBiases.aggression, 1.2);
  assert.deepEqual(result.matchedRules, ["High ego sharpens taunting tone"]);
});
