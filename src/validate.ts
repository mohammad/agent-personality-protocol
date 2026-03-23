import {
  APP_VERSION,
  type Condition,
  type Effect,
  type JsonObject,
  type JsonValue,
  type MemoryRefEntry,
  type MemoryRefs,
  type Policy,
  type Profile,
  type Rule,
  type Session,
  type SpeechStyle,
  type State,
  type ValidationIssue,
  type ValidationResult
} from "./types.js";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.every(isJsonValue);
  }

  if (isObject(value)) {
    return Object.values(value).every(isJsonValue);
  }

  return false;
}

function push(issues: ValidationIssue[], path: string, message: string): void {
  issues.push({ path, message });
}

function validateVersion(value: unknown, path: string, issues: ValidationIssue[]): value is typeof APP_VERSION {
  if (value !== APP_VERSION) {
    push(issues, path, `must be "${APP_VERSION}"`);
    return false;
  }
  return true;
}

function validateOptionalId(value: unknown, path: string, issues: ValidationIssue[]): void {
  if (value !== undefined && (typeof value !== "string" || value.length === 0)) {
    push(issues, path, "must be a non-empty string when present");
  }
}

function validateScalar01Map(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  requireNonEmpty: boolean
): value is Record<string, number> {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  const entries = Object.entries(value);
  if (requireNonEmpty && entries.length === 0) {
    push(issues, path, "must contain at least one entry");
  }

  for (const [key, item] of entries) {
    if (typeof item !== "number" || item < 0 || item > 1) {
      push(issues, `${path}.${key}`, "must be a number between 0 and 1");
    }
  }

  return true;
}

function validatePositiveNumberMap(
  value: unknown,
  path: string,
  issues: ValidationIssue[]
): value is Record<string, number> {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  for (const [key, item] of Object.entries(value)) {
    if (typeof item !== "number" || item <= 0) {
      push(issues, `${path}.${key}`, "must be a number greater than 0");
    }
  }

  return true;
}

function validateSpeechStyle(value: unknown, path: string, issues: ValidationIssue[]): value is SpeechStyle {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  if (value.tone !== undefined && typeof value.tone !== "string") {
    push(issues, `${path}.tone`, "must be a string");
  }
  if (value.verbosity !== undefined && typeof value.verbosity !== "string") {
    push(issues, `${path}.verbosity`, "must be a string");
  }
  if (value.style !== undefined) {
    if (!Array.isArray(value.style) || !value.style.every((item) => typeof item === "string")) {
      push(issues, `${path}.style`, "must be an array of strings");
    }
  }

  return true;
}

function validateContext(value: unknown, path: string, issues: ValidationIssue[]): value is JsonObject {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  for (const [key, item] of Object.entries(value)) {
    if (!isJsonValue(item)) {
      push(issues, `${path}.${key}`, "must be valid JSON data");
    }
  }

  return true;
}

function validateMemoryRefEntry(value: unknown, path: string, issues: ValidationIssue[]): value is MemoryRefEntry {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  if (typeof value.type !== "string" || value.type.length === 0) {
    push(issues, `${path}.type`, "must be a non-empty string");
  }

  const hasUri = typeof value.uri === "string" && value.uri.length > 0;
  const hasLabel = typeof value.label === "string" && value.label.length > 0;
  if (!hasUri && !hasLabel) {
    push(issues, path, 'must include at least one of "uri" or "label"');
  }

  if (value.uri !== undefined && !hasUri) {
    push(issues, `${path}.uri`, "must be a non-empty string");
  }
  if (value.label !== undefined && !hasLabel) {
    push(issues, `${path}.label`, "must be a non-empty string");
  }
  if (value.scope !== undefined && typeof value.scope !== "string") {
    push(issues, `${path}.scope`, "must be a string");
  }
  if (
    value.priority !== undefined &&
    (typeof value.priority !== "number" || value.priority < 0 || value.priority > 1)
  ) {
    push(issues, `${path}.priority`, "must be a number between 0 and 1");
  }

  return true;
}

function validateCondition(value: unknown, path: string, issues: ValidationIssue[]): value is Condition {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  const selectors = ["trait", "emotion", "modifier", "context_key"] as const;
  const selectorCount = selectors.filter((key) => typeof value[key] === "string" && (value[key] as string).length > 0).length;

  if (selectorCount === 0) {
    push(issues, path, 'must include one of "trait", "emotion", "modifier", or "context_key"');
  }

  for (const key of selectors) {
    if (value[key] !== undefined && (typeof value[key] !== "string" || (value[key] as string).length === 0)) {
      push(issues, `${path}.${key}`, "must be a non-empty string");
    }
  }

  const comparisonKeys = ["eq", "neq", "gt", "gte", "lt", "lte", "in"] as const;
  const hasComparison = comparisonKeys.some((key) => value[key] !== undefined);
  if (!hasComparison) {
    push(issues, path, "must include at least one comparison operator");
  }

  if (value.eq !== undefined && !isJsonValue(value.eq)) {
    push(issues, `${path}.eq`, "must be valid JSON data");
  }
  if (value.neq !== undefined && !isJsonValue(value.neq)) {
    push(issues, `${path}.neq`, "must be valid JSON data");
  }

  for (const key of ["gt", "gte", "lt", "lte"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "number") {
      push(issues, `${path}.${key}`, "must be a number");
    }
  }

  if (value.in !== undefined) {
    if (!Array.isArray(value.in) || !value.in.every(isJsonValue)) {
      push(issues, `${path}.in`, "must be an array of valid JSON values");
    }
  }

  return true;
}

function validateEffect(value: unknown, path: string, issues: ValidationIssue[]): value is Effect {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  if (value.behavior_biases !== undefined) {
    validatePositiveNumberMap(value.behavior_biases, `${path}.behavior_biases`, issues);
  }
  if (value.speech_style !== undefined) {
    validateSpeechStyle(value.speech_style, `${path}.speech_style`, issues);
  }
  if (value.response_constraints !== undefined) {
    validateContext(value.response_constraints, `${path}.response_constraints`, issues);
  }

  return true;
}

function validateRule(value: unknown, path: string, issues: ValidationIssue[]): value is Rule {
  if (!isObject(value)) {
    push(issues, path, "must be an object");
    return false;
  }

  validateCondition(value.when, `${path}.when`, issues);
  validateEffect(value.effect, `${path}.effect`, issues);

  if (value.priority !== undefined && !Number.isInteger(value.priority)) {
    push(issues, `${path}.priority`, "must be an integer");
  }
  if (value.label !== undefined && typeof value.label !== "string") {
    push(issues, `${path}.label`, "must be a string");
  }

  return true;
}

export function validateProfile(value: unknown): ValidationResult<Profile> {
  const issues: ValidationIssue[] = [];

  if (!isObject(value)) {
    return { ok: false, issues: [{ path: "$", message: "must be an object" }] };
  }

  validateOptionalId(value.id, "$.id", issues);
  validateVersion(value.version, "$.version", issues);

  if (typeof value.archetype !== "string" || value.archetype.length === 0) {
    push(issues, "$.archetype", "must be a non-empty string");
  }

  validateScalar01Map(value.traits, "$.traits", issues, true);

  if (value.speech_style !== undefined) {
    validateSpeechStyle(value.speech_style, "$.speech_style", issues);
  }
  if (value.behavior_biases !== undefined) {
    validatePositiveNumberMap(value.behavior_biases, "$.behavior_biases", issues);
  }

  return issues.length === 0 ? { ok: true, value: value as Profile, issues: [] } : { ok: false, issues };
}

export function validateState(value: unknown): ValidationResult<State> {
  const issues: ValidationIssue[] = [];

  if (!isObject(value)) {
    return { ok: false, issues: [{ path: "$", message: "must be an object" }] };
  }

  validateOptionalId(value.id, "$.id", issues);
  validateVersion(value.version, "$.version", issues);

  if (value.emotions !== undefined) {
    validateScalar01Map(value.emotions, "$.emotions", issues, true);
  }
  if (value.context !== undefined) {
    validateContext(value.context, "$.context", issues);
  }
  if (value.modifiers !== undefined) {
    validateScalar01Map(value.modifiers, "$.modifiers", issues, true);
  }
  if (value.updated_at !== undefined && typeof value.updated_at !== "string") {
    push(issues, "$.updated_at", "must be a string");
  }

  return issues.length === 0 ? { ok: true, value: value as State, issues: [] } : { ok: false, issues };
}

export function validateMemoryRefs(value: unknown): ValidationResult<MemoryRefs> {
  const issues: ValidationIssue[] = [];

  if (!isObject(value)) {
    return { ok: false, issues: [{ path: "$", message: "must be an object" }] };
  }

  validateOptionalId(value.id, "$.id", issues);
  validateVersion(value.version, "$.version", issues);

  if (!Array.isArray(value.refs)) {
    push(issues, "$.refs", "must be an array");
  } else {
    value.refs.forEach((entry, index) => {
      validateMemoryRefEntry(entry, `$.refs[${index}]`, issues);
    });
  }

  return issues.length === 0 ? { ok: true, value: value as MemoryRefs, issues: [] } : { ok: false, issues };
}

export function validatePolicy(value: unknown): ValidationResult<Policy> {
  const issues: ValidationIssue[] = [];

  if (!isObject(value)) {
    return { ok: false, issues: [{ path: "$", message: "must be an object" }] };
  }

  validateOptionalId(value.id, "$.id", issues);
  validateVersion(value.version, "$.version", issues);

  if (!Array.isArray(value.rules)) {
    push(issues, "$.rules", "must be an array");
  } else {
    value.rules.forEach((rule, index) => {
      validateRule(rule, `$.rules[${index}]`, issues);
    });
  }

  if (value.default_effect !== undefined) {
    validateEffect(value.default_effect, "$.default_effect", issues);
  }

  return issues.length === 0 ? { ok: true, value: value as Policy, issues: [] } : { ok: false, issues };
}

export function validateSession(value: unknown): ValidationResult<Session> {
  const issues: ValidationIssue[] = [];

  if (!isObject(value)) {
    return { ok: false, issues: [{ path: "$", message: "must be an object" }] };
  }

  validateVersion(value.version, "$.version", issues);

  const profileResult = validateProfile(value.profile);
  if (!profileResult.ok) {
    issues.push(...profileResult.issues.map((issue) => ({ path: `$.profile${issue.path.slice(1)}`, message: issue.message })));
  }

  if (value.state !== undefined) {
    const stateResult = validateState(value.state);
    if (!stateResult.ok) {
      issues.push(...stateResult.issues.map((issue) => ({ path: `$.state${issue.path.slice(1)}`, message: issue.message })));
    }
  }

  if (value.memory_refs !== undefined) {
    const memoryResult = validateMemoryRefs(value.memory_refs);
    if (!memoryResult.ok) {
      issues.push(...memoryResult.issues.map((issue) => ({ path: `$.memory_refs${issue.path.slice(1)}`, message: issue.message })));
    }
  }

  if (value.policy !== undefined) {
    const policyResult = validatePolicy(value.policy);
    if (!policyResult.ok) {
      issues.push(...policyResult.issues.map((issue) => ({ path: `$.policy${issue.path.slice(1)}`, message: issue.message })));
    }
  }

  return issues.length === 0 ? { ok: true, value: value as Session, issues: [] } : { ok: false, issues };
}

export function validateAppDocument(
  value: unknown
): ValidationResult<Profile | State | MemoryRefs | Policy | Session> {
  const validators = [validateSession, validateProfile, validateState, validateMemoryRefs, validatePolicy] as const;

  for (const validator of validators) {
    const result = validator(value);
    if (result.ok) {
      return result;
    }
  }

  const issues: ValidationIssue[] = [];
  if (isObject(value)) {
    if ("profile" in value) {
      return validateSession(value);
    }
    if ("archetype" in value || "traits" in value) {
      return validateProfile(value);
    }
    if ("refs" in value) {
      return validateMemoryRefs(value);
    }
    if ("rules" in value) {
      return validatePolicy(value);
    }
    return validateState(value);
  }

  issues.push({ path: "$", message: "must be a valid APP object" });
  return { ok: false, issues };
}
