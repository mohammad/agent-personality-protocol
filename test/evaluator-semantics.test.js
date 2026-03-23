import test from "node:test";
import assert from "node:assert/strict";

import { evaluateApp } from "../dist/index.js";

test("default effect applies before matched rules and later rules override earlier keys", () => {
  const result = evaluateApp({
    profile: {
      version: "1.0",
      archetype: "tester",
      traits: {
        confidence: 0.9
      },
      speech_style: {
        tone: "neutral"
      },
      behavior_biases: {
        aggression: 1.0
      }
    },
    policy: {
      version: "1.0",
      default_effect: {
        speech_style: {
          verbosity: "medium"
        },
        behavior_biases: {
          aggression: 1.1
        }
      },
      rules: [
        {
          label: "first",
          when: {
            trait: "confidence",
            gte: 0.8
          },
          effect: {
            behavior_biases: {
              aggression: 1.2
            }
          },
          priority: 10
        },
        {
          label: "second",
          when: {
            trait: "confidence",
            gte: 0.8
          },
          effect: {
            behavior_biases: {
              aggression: 1.4
            }
          },
          priority: 5
        }
      ]
    }
  });

  assert.equal(result.speechStyle.verbosity, "medium");
  assert.equal(result.behaviorBiases.aggression, 1.4);
  assert.deepEqual(result.matchedRules, ["first", "second"]);
});

test("rules with equal priority preserve source order", () => {
  const result = evaluateApp({
    profile: {
      version: "1.0",
      archetype: "tester",
      traits: {
        ego: 0.95
      }
    },
    policy: {
      version: "1.0",
      rules: [
        {
          label: "tone-first",
          when: {
            trait: "ego",
            gt: 0.8
          },
          effect: {
            speech_style: {
              tone: "sharp"
            }
          },
          priority: 50
        },
        {
          label: "tone-second",
          when: {
            trait: "ego",
            gt: 0.8
          },
          effect: {
            speech_style: {
              tone: "taunting"
            }
          },
          priority: 50
        }
      ]
    }
  });

  assert.equal(result.speechStyle.tone, "taunting");
  assert.deepEqual(result.matchedRules, ["tone-first", "tone-second"]);
});
