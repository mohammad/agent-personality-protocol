import { runStoryCli } from "./story/runtime.mjs";

runStoryCli().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
