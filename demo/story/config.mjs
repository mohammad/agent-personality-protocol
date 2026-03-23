import { readFileSync } from "node:fs";

const characters = JSON.parse(readFileSync(new URL("./data/characters.json", import.meta.url), "utf8"));
const roles = JSON.parse(readFileSync(new URL("./data/roles.json", import.meta.url), "utf8"));

export const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-5-mini";
export const DEFAULT_SCENE =
  "Two estranged childhood best friends break into their old neighborhood movie theater on the last night before it is demolished.";

export const characterConfigs = characters;
export const sceneGuideConfig = roles.sceneGuide;
export const ambientConfig = roles.ambient;
