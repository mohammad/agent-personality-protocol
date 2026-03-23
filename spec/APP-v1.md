# Agent Personality Protocol (APP) v1

## 1. Status

This document defines version `1.0` of the Agent Personality Protocol (APP).

The key words "MUST", "MUST NOT", "REQUIRED", "SHOULD", "SHOULD NOT", and "MAY" in this document are to be interpreted as described in RFC 2119 and RFC 8174.

## 2. Purpose

APP is a portable schema and runtime contract for representing:

- stable identity
- dynamic state
- behavior modifiers
- expression style
- memory integration points

APP is not:

- a full agent framework
- a planner
- a memory system
- a replacement for MCP, A2A, or orchestration runtimes

APP standardizes the identity and behavior layer that can be transported across runtimes, providers, and frameworks.

## 3. Design Goals

An APP implementation SHOULD aim to preserve:

- portability across runtimes
- explicit separation of stable identity from dynamic state
- compatibility with external memory systems
- deterministic enough evaluation that two conforming runtimes produce materially similar behavior
- graceful degradation when optional fields are absent

## 4. Core Objects

APP v1 defines four normative object types:

1. `Profile`
2. `State`
3. `MemoryRefs`
4. `Policy`

An implementation MAY transport these objects independently or bundle them into a single runtime document. When bundled, the bundle is referred to in this specification as a `Session`.

## 5. Common Conventions

### 5.1 Versioning

Every top-level APP object MUST include a `version` field.

- The `version` value for this specification is `1.0`.
- A consumer MUST reject objects with a higher incompatible major version.
- A consumer MAY accept objects with the same major version and a different minor version if it ignores unknown fields safely.

### 5.2 Identifiers

Top-level objects SHOULD include an `id`.

- `id` MUST be a non-empty string.
- `id` SHOULD be stable across transports for the same logical object.
- `id` uniqueness is scoped to the producer unless an external namespace is defined.

### 5.3 Numeric Domains

APP v1 uses two numeric conventions:

- scalar traits and state intensities: `0.0` to `1.0`
- behavior bias multipliers: implementation-defined positive numbers, with `1.0` representing neutral weighting

Consumers MUST clamp out-of-range scalar values into `0.0` to `1.0` if they choose to recover from invalid input. Consumers MAY instead reject invalid input.

### 5.4 Unknown Fields

Producers MAY include extension fields.

- Consumers SHOULD ignore unknown fields they do not understand.
- Producers SHOULD prefix implementation-specific extension fields with `x_` to reduce collision risk.

## 6. Profile

### 6.1 Definition

A `Profile` defines the stable identity baseline for an agent. It is expected to change rarely relative to runtime state.

### 6.2 Required Fields

A conforming `Profile` MUST contain:

- `version`
- `archetype`
- `traits`

### 6.3 Structure

```json
{
  "id": "string",
  "version": "1.0",
  "archetype": "string",
  "traits": {
    "trait_name": 0.0
  },
  "speech_style": {
    "tone": "string",
    "verbosity": "low | medium | high | custom-string",
    "style": ["string"]
  },
  "behavior_biases": {
    "behavior_name": 1.0
  },
  "x_*": "extension"
}
```

### 6.4 Field Semantics

#### `archetype`

- MUST be a string
- SHOULD name the dominant behavioral persona
- SHOULD remain stable for the lifetime of the profile

Examples: `aggressive_showman`, `patient_mentor`, `forensic_analyst`

#### `traits`

- MUST be an object mapping trait names to scalar values in `0.0` to `1.0`
- MUST contain at least one entry
- trait keys SHOULD be lowercase snake_case
- trait semantics are producer-defined but SHOULD be documented if shared across systems

Traits represent baseline dispositions. They are not momentary conditions.

#### `speech_style`

`speech_style` is OPTIONAL. When present:

- `tone` SHOULD describe the default affective tone
- `verbosity` SHOULD express default response density
- `style` SHOULD be an array of lexical or rhetorical descriptors

This object controls outward expression rather than decision policy.

#### `behavior_biases`

`behavior_biases` is OPTIONAL. When present:

- keys identify behavior dimensions such as `aggression`, `bluffing`, or `caution`
- values MUST be greater than `0`
- `1.0` means neutral
- values greater than `1.0` amplify a behavior tendency
- values between `0` and `1.0` dampen a behavior tendency

Behavior biases are weights, not probabilities.

## 7. State

### 7.1 Definition

A `State` captures dynamic runtime conditions that may change frequently during interaction.

### 7.2 Required Fields

A conforming `State` MUST contain:

- `version`

At least one of the following SHOULD be present:

- `emotions`
- `context`
- `modifiers`

### 7.3 Structure

```json
{
  "id": "string",
  "version": "1.0",
  "emotions": {
    "emotion_name": 0.0
  },
  "context": {
    "context_key": "value"
  },
  "modifiers": {
    "modifier_name": 0.0
  },
  "updated_at": "RFC3339 timestamp",
  "x_*": "extension"
}
```

### 7.4 Field Semantics

#### `emotions`

- maps runtime affect labels to scalar intensity values in `0.0` to `1.0`
- examples include `confidence`, `frustration`, `curiosity`, `fear`
- emotion labels are producer-defined

#### `context`

- stores non-emotional situational variables
- MAY contain strings, numbers, booleans, arrays, or objects
- SHOULD be limited to values that matter for behavior selection

Examples: `environment`, `role`, `stakes`, `relationship`, `task_phase`

#### `modifiers`

`modifiers` are transient behavior controls that act like overlays on top of the `Profile`.

Examples:

- `fatigue`
- `urgency`
- `suspicion`
- `restraint`

Unlike `traits`, modifiers are expected to fluctuate at runtime.

#### `updated_at`

- SHOULD be an RFC3339 timestamp
- SHOULD reflect the producer's last mutation time for the state object

## 8. MemoryRefs

### 8.1 Definition

`MemoryRefs` provides references to external memory systems. APP does not define storage, retrieval, persistence, ranking, or lifecycle management of those memories.

### 8.2 Required Fields

A conforming `MemoryRefs` MUST contain:

- `version`
- `refs`

### 8.3 Structure

```json
{
  "id": "string",
  "version": "1.0",
  "refs": [
    {
      "type": "string",
      "uri": "string",
      "label": "string",
      "scope": "string",
      "priority": 0.0
    }
  ],
  "x_*": "extension"
}
```

### 8.4 Ref Entry Semantics

Each `refs` entry:

- MUST include `type`
- MUST include either `uri` or `label`
- MAY include both

Recommended meanings:

- `type`: category such as `episodic`, `semantic`, `summary`, `relationship`, `vector_index`
- `uri`: locator in an external system
- `label`: human-readable identifier
- `scope`: retrieval scope such as `global`, `conversation`, `user`, `team`, `task`
- `priority`: optional scalar preference from `0.0` to `1.0`

`priority` does not mandate retrieval order; it only expresses a producer hint.

## 9. Policy

### 9.1 Definition

A `Policy` maps `Profile` and `State` into behavior outputs. It is the normative bridge between who the agent is and how it should act right now.

### 9.2 Required Fields

A conforming `Policy` MUST contain:

- `version`
- `rules`

### 9.3 Structure

```json
{
  "id": "string",
  "version": "1.0",
  "rules": [
    {
      "when": {
        "trait": "risk_tolerance",
        "gte": 0.8
      },
      "effect": {
        "behavior_biases": {
          "aggression": 1.2
        },
        "speech_style": {
          "tone": "taunting"
        }
      },
      "priority": 100,
      "label": "string"
    }
  ],
  "default_effect": {
    "behavior_biases": {},
    "speech_style": {}
  },
  "x_*": "extension"
}
```

### 9.4 Rule Semantics

Each rule:

- MUST contain `when`
- MUST contain `effect`
- MAY contain `priority`
- MAY contain `label`

Rules are evaluated against the current `Profile`, `State`, and optionally `MemoryRefs`.

### 9.5 Condition Model

APP v1 defines a minimal condition model for interoperability.

A `when` object MAY contain:

- `trait`: a trait key to inspect
- `emotion`: an emotion key to inspect
- `modifier`: a modifier key to inspect
- `context_key`: a context key to inspect
- comparison operators: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `in`

Interoperable rule examples:

- `{ "trait": "ego", "gte": 0.8 }`
- `{ "emotion": "anger", "gt": 0.6 }`
- `{ "context_key": "stakes", "eq": "high" }`

Producers MAY support compound expressions through extensions, but a baseline APP v1 consumer only needs to support single-clause conditions.

### 9.6 Effect Model

An `effect` object MAY modify:

- `behavior_biases`
- `speech_style`
- `response_constraints`

`response_constraints` is OPTIONAL and may include producer-defined values such as:

- `max_length`
- `directness`
- `risk_posture`

Consumers that do not understand a constraint SHOULD ignore it.

### 9.7 Rule Ordering

Rules MUST be applied in descending `priority` order.

- If `priority` is absent, it defaults to `0`.
- If multiple rules have the same `priority`, source order MUST be preserved.
- If multiple rules write the same key, later-applied rules override earlier values.
- If multiple rules write different keys, the effects are merged.
- Arrays written by effects, including `speech_style.style`, replace earlier arrays rather than being concatenated.

For APP v1 interoperability, override semantics are REQUIRED for the same key. Additive composition MAY be offered only through explicit extensions.

## 10. Runtime Evaluation Semantics

### 10.1 Inputs

A runtime evaluation consumes:

- one `Profile`
- zero or one `State`
- zero or one `MemoryRefs`
- zero or one `Policy`

### 10.2 Derived Behavior

The consumer SHOULD derive behavior in this order:

1. Initialize baseline behavior from `Profile`.
2. Overlay any runtime influence derived directly from `State`.
3. Apply `Policy.default_effect`, if present.
4. Evaluate `Policy.rules` against the current inputs.
5. Apply matched rule effects in descending priority order.
6. Produce an effective behavior view for use by the host runtime.

### 10.3 Effective Behavior View

The derived view SHOULD expose at least:

- effective speech style
- effective behavior biases
- optional response constraints

This derived view is not itself a required APP object, but implementations SHOULD make it inspectable for debugging and portability testing.

### 10.4 State Influence Guidance

APP v1 does not prescribe a single mathematical formula for translating state into behavior. To remain interoperable, consumers SHOULD follow these principles:

- `Profile` defines baseline defaults
- `State` modulates but SHOULD NOT silently replace baseline identity
- `Policy` performs explicit remapping and override
- absent `State` MUST NOT invalidate the `Profile`
- a consumer MAY choose not to derive any direct effect from `State` outside `Policy`; this remains conformant if documented

### 10.5 Determinism Guidance

A conforming implementation SHOULD document:

- whether it clamps invalid numeric inputs
- how, if at all, direct state influence is applied outside `Policy`
- which extensions it supports

## 11. Session Bundle

For transport convenience, implementations MAY bundle APP objects into a `Session`.

### 11.1 Structure

```json
{
  "version": "1.0",
  "profile": { "...": "Profile" },
  "state": { "...": "State" },
  "memory_refs": { "...": "MemoryRefs" },
  "policy": { "...": "Policy" }
}
```

### 11.2 Bundle Rules

- `profile` MUST be present
- `state`, `memory_refs`, and `policy` are OPTIONAL
- each embedded object SHOULD itself declare `version`

## 12. Validation Requirements

A producer claiming APP v1 conformance:

- MUST emit valid JSON
- MUST satisfy the field requirements for each object type it emits
- SHOULD validate objects against a published schema before transport

A consumer claiming APP v1 conformance:

- MUST correctly parse conforming documents
- SHOULD ignore unknown extension fields
- SHOULD provide useful diagnostics for invalid inputs

## 13. Security and Safety Considerations

APP can meaningfully influence agent behavior. Implementers SHOULD treat APP inputs as policy-bearing configuration.

At minimum, implementers SHOULD:

- validate all untrusted APP payloads
- constrain dangerous or unsafe downstream actions outside APP itself
- treat memory URIs as untrusted external references
- avoid assuming that personality settings justify bypassing host safety policy

APP defines behavior expression, not safety authority.

## 14. Example Profile

```json
{
  "id": "mamba_v1",
  "version": "1.0",
  "archetype": "aggressive_showman",
  "traits": {
    "risk_tolerance": 0.9,
    "ego": 0.8,
    "patience": 0.3,
    "deception": 0.7
  },
  "speech_style": {
    "tone": "taunting",
    "verbosity": "short",
    "style": ["sarcastic", "playful"]
  },
  "behavior_biases": {
    "aggression": 1.3,
    "bluffing": 1.5,
    "revenge": 1.2
  }
}
```

## 15. Conformance Summary

An implementation may claim:

- `APP v1 Profile` conformance
- `APP v1 State` conformance
- `APP v1 MemoryRefs` conformance
- `APP v1 Policy` conformance
- `APP v1 Session` conformance

A generic claim of `APP v1` SHOULD specify which object types are supported.
