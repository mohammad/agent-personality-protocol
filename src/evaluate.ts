import type {
  Condition,
  Effect,
  EffectiveBehavior,
  EvaluateAppInput,
  JsonValue,
  ResponseConstraints,
  Rule,
  SpeechStyle
} from "./types.js";
import { validatePolicy, validateProfile, validateSession, validateState } from "./validate.js";

function mergeSpeechStyle(base: SpeechStyle, patch?: SpeechStyle): SpeechStyle {
  if (!patch) {
    return { ...base };
  }

  return {
    ...base,
    ...patch,
    ...(patch.style ? { style: [...patch.style] } : {})
  };
}

function mergeConstraints(
  base: ResponseConstraints,
  patch?: ResponseConstraints
): ResponseConstraints {
  if (!patch) {
    return { ...base };
  }

  return {
    ...base,
    ...patch
  };
}

function isEqualJson(a: JsonValue | undefined, b: JsonValue | undefined): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function readConditionTarget(
  condition: Condition,
  input: EvaluateAppInput
): JsonValue | undefined {
  if (condition.trait) {
    return input.profile.traits[condition.trait];
  }
  if (condition.emotion) {
    return input.state?.emotions?.[condition.emotion];
  }
  if (condition.modifier) {
    return input.state?.modifiers?.[condition.modifier];
  }
  if (condition.context_key) {
    return input.state?.context?.[condition.context_key];
  }
  return undefined;
}

function matchesCondition(condition: Condition, input: EvaluateAppInput): boolean {
  const target = readConditionTarget(condition, input);

  if (condition.eq !== undefined && !isEqualJson(target, condition.eq)) {
    return false;
  }
  if (condition.neq !== undefined && isEqualJson(target, condition.neq)) {
    return false;
  }

  for (const [key, operator] of [
    ["gt", (left: number, right: number) => left > right],
    ["gte", (left: number, right: number) => left >= right],
    ["lt", (left: number, right: number) => left < right],
    ["lte", (left: number, right: number) => left <= right]
  ] as const) {
    const comparator = condition[key];
    if (comparator !== undefined) {
      if (typeof target !== "number" || !operator(target, comparator)) {
        return false;
      }
    }
  }

  if (condition.in !== undefined) {
    const found = condition.in.some((item) => isEqualJson(item, target));
    if (!found) {
      return false;
    }
  }

  return true;
}

function applyEffect(current: EffectiveBehavior, effect: Effect): EffectiveBehavior {
  return {
    speechStyle: mergeSpeechStyle(current.speechStyle, effect.speech_style),
    behaviorBiases: {
      ...current.behaviorBiases,
      ...(effect.behavior_biases ?? {})
    },
    responseConstraints: mergeConstraints(current.responseConstraints, effect.response_constraints),
    matchedRules: [...current.matchedRules]
  };
}

function sortRules(rules: Rule[]): Rule[] {
  return [...rules]
    .map((rule, index) => ({ rule, index }))
    .sort((left, right) => {
      const priorityDelta = (right.rule.priority ?? 0) - (left.rule.priority ?? 0);
      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return left.index - right.index;
    })
    .map(({ rule }) => rule);
}

export function evaluateApp(input: EvaluateAppInput): EffectiveBehavior {
  const profileResult = validateProfile(input.profile);
  if (!profileResult.ok) {
    throw new Error(`Invalid APP profile: ${profileResult.issues[0]?.path} ${profileResult.issues[0]?.message}`);
  }

  if (input.state !== undefined) {
    const stateResult = validateState(input.state);
    if (!stateResult.ok) {
      throw new Error(`Invalid APP state: ${stateResult.issues[0]?.path} ${stateResult.issues[0]?.message}`);
    }
  }

  if (input.policy !== undefined) {
    const policyResult = validatePolicy(input.policy);
    if (!policyResult.ok) {
      throw new Error(`Invalid APP policy: ${policyResult.issues[0]?.path} ${policyResult.issues[0]?.message}`);
    }
  }

  let effective: EffectiveBehavior = {
    speechStyle: input.profile.speech_style ? mergeSpeechStyle({}, input.profile.speech_style) : {},
    behaviorBiases: { ...(input.profile.behavior_biases ?? {}) },
    responseConstraints: {},
    matchedRules: []
  };

  if (input.policy?.default_effect) {
    effective = applyEffect(effective, input.policy.default_effect);
  }

  for (const rule of sortRules(input.policy?.rules ?? [])) {
    if (matchesCondition(rule.when, input)) {
      effective = applyEffect(effective, rule.effect);
      effective.matchedRules.push(rule.label ?? "unnamed_rule");
    }
  }

  return effective;
}

export function evaluateSessionDocument(document: unknown): EffectiveBehavior {
  const validation = validateSession(document);
  if (!validation.ok) {
    throw new Error(`Invalid APP document: ${validation.issues[0]?.path} ${validation.issues[0]?.message}`);
  }

  const input: EvaluateAppInput = {
    profile: validation.value.profile,
    ...(validation.value.state ? { state: validation.value.state } : {}),
    ...(validation.value.memory_refs ? { memoryRefs: validation.value.memory_refs } : {}),
    ...(validation.value.policy ? { policy: validation.value.policy } : {})
  };

  return evaluateApp(input);
}
