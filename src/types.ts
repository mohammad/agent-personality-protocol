export const APP_VERSION = "1.0" as const;

export type AppVersion = typeof APP_VERSION;
export type Scalar01 = number;
export type PositiveNumber = number;

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue;
}

export interface SpeechStyle {
  tone?: string;
  verbosity?: string;
  style?: string[];
  [key: string]: JsonValue | undefined;
}

export interface ResponseConstraints {
  [key: string]: JsonValue;
}

export interface Profile {
  id?: string;
  version: AppVersion;
  archetype: string;
  traits: Record<string, Scalar01>;
  speech_style?: SpeechStyle;
  behavior_biases?: Record<string, PositiveNumber>;
  [key: string]: unknown;
}

export interface State {
  id?: string;
  version: AppVersion;
  emotions?: Record<string, Scalar01>;
  context?: JsonObject;
  modifiers?: Record<string, Scalar01>;
  updated_at?: string;
  [key: string]: unknown;
}

export interface MemoryRefEntry {
  type: string;
  uri?: string;
  label?: string;
  scope?: string;
  priority?: Scalar01;
  [key: string]: unknown;
}

export interface MemoryRefs {
  id?: string;
  version: AppVersion;
  refs: MemoryRefEntry[];
  [key: string]: unknown;
}

export interface Condition {
  trait?: string;
  emotion?: string;
  modifier?: string;
  context_key?: string;
  eq?: JsonValue;
  neq?: JsonValue;
  gt?: number;
  gte?: number;
  lt?: number;
  lte?: number;
  in?: JsonValue[];
  [key: string]: unknown;
}

export interface Effect {
  behavior_biases?: Record<string, PositiveNumber>;
  speech_style?: SpeechStyle;
  response_constraints?: ResponseConstraints;
  [key: string]: unknown;
}

export interface Rule {
  id?: string;
  when: Condition;
  effect: Effect;
  priority?: number;
  label?: string;
  [key: string]: unknown;
}

export interface Policy {
  id?: string;
  version: AppVersion;
  rules: Rule[];
  default_effect?: Effect;
  [key: string]: unknown;
}

export interface Session {
  version: AppVersion;
  profile: Profile;
  state?: State;
  memory_refs?: MemoryRefs;
  policy?: Policy;
  [key: string]: unknown;
}

export interface EffectiveBehavior {
  speechStyle: SpeechStyle;
  behaviorBiases: Record<string, PositiveNumber>;
  responseConstraints: ResponseConstraints;
  matchedRules: string[];
}

export interface EvaluateAppInput {
  profile: Profile;
  state?: State;
  memoryRefs?: MemoryRefs;
  policy?: Policy;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationSuccess<T> {
  ok: true;
  value: T;
  issues: [];
}

export interface ValidationFailure {
  ok: false;
  issues: ValidationIssue[];
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;
