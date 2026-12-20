import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { ENGINE_URL, type EngineWorker } from "../../src/engine/stockfish";

// The same build the game ships.
const ENGINE = createRequire(import.meta.url).resolve(
  `stockfish/bin/${ENGINE_URL.split("/").at(-1)}`,
);

/** Stockfish as its own process, standing in for the browser's Web Worker. */
export function nodeEngine(): EngineWorker {
  const child = spawn(process.execPath, [ENGINE], { stdio: ["pipe", "pipe", "inherit"] });
  let quitting = false;
  const worker: EngineWorker = {
    onmessage: null,
    onerror: null,
    postMessage: (command) => child.stdin.write(`${command}\n`),
    terminate: () => {
      quitting = true;
      child.kill();
    },
  };
  createInterface({ input: child.stdout }).on("line", (line) => worker.onmessage?.({ data: line }));
  child.on("exit", (code) => {
    if (!quitting) worker.onerror?.(new Error(`Stockfish stopped (${code})`));
  });
  return worker;
}
