// Measures how strong the bot is at each level (BOT-09, BOT-10). See docs/engineering.md.
// Vite loads the TypeScript, so that the game's own engine code is what's run.
import { runnerImport } from "vite";

const { module } = await runnerImport("./scripts/calibration/run.ts");
await module.calibrate(process.argv.slice(2));
