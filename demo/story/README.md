# Story Demo

This demo uses APP to drive a movie-scene generator between two old friends.

## Premise

Two estranged childhood best friends sneak back into their boarded-up neighborhood movie theater on the night before it is demolished.

## Structure

- `config.mjs`: loads character and role data
- `helpers.mjs`: deterministic fallback, beat helpers, and formatting
- `turn-engine.mjs`: beat phases, event generation, and state diffs
- `context-builder.mjs`: evolves runtime state from dialogue, beat pressure, and interruptions
- `memory-store.mjs`: static and runtime memory retrieval
- `openai-client.mjs`: OpenAI calls for dialogue and scene beats
- `runtime.mjs`: the CLI loop
- `data/`: JSON character and role config
- `memory/`: backstory memory used by `MemoryRefs`

## Story Beats

The scene evolves through:

1. arrival
2. nostalgia
3. wound
4. confession
5. choice

The runtime keeps APP centered:

- `Profile` gives stable personality
- `State` drifts as the scene intensifies
- `Policy` changes expression and behavior
- `MemoryRefs` bring in backstory and runtime memories
