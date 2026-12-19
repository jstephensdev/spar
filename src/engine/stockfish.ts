/** The lite, single-threaded engine, copied from the stockfish package at build time. */
export const ENGINE_URL = "/engine/stockfish-19-lite-single.js";

/** The parts of a Web Worker used here, so tests can stand one in. */
export type EngineWorker = {
  postMessage: (command: string) => void;
  terminate: () => void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
};

/** How long past its thinking time Stockfish gets before it counts as failed (BOT-12). */
const GRACE_MS = 10_000;

type Search = { resolve: (move: string) => void; reject: (error: Error) => void };

/**
 * Talks to Stockfish running in a worker, in its text protocol (UCI). The
 * search happens off the main thread, so the page stays responsive (BOT-01).
 */
export function createStockfish(worker: EngineWorker) {
  let search: Search | undefined;
  // UCI has the engine say it's ready before its first search.
  let ready = false;
  // A search asked for before then.
  let waiting: (() => void) | undefined;
  // Set once the engine can't be used any more.
  let stopped: Error | undefined;

  function finish(settle: (current: Search) => void) {
    const current = search;
    search = undefined;
    if (current) settle(current);
  }

  function stop(reason: string) {
    const error = new Error(reason);
    stopped = error;
    finish((current) => current.reject(error));
  }

  worker.onmessage = ({ data }) => {
    if (data === "uciok") worker.postMessage("isready");
    if (data === "readyok") {
      ready = true;
      waiting?.();
      waiting = undefined;
    }
    // The answer looks like "bestmove e2e4 ponder e7e5". Other lines are progress.
    const [word, move] = String(data).split(" ");
    if (word !== "bestmove") return;
    finish(({ resolve, reject }) => {
      // Stockfish says "(none)"; the UCI specification says "0000".
      if (!move || move === "(none)" || move === "0000")
        reject(new Error("Stockfish has no move here"));
      else resolve(move);
    });
  };
  worker.onerror = () => stop("Stockfish failed");
  worker.postMessage("uci");

  return {
    /** The best move in this position, such as "e2e4" or "e7e8q". */
    bestMove(fen: string, movetimeMs: number): Promise<string> {
      if (stopped) return Promise.reject(stopped);
      if (search) return Promise.reject(new Error("Stockfish is already thinking"));

      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => stop("Stockfish didn't answer"), movetimeMs + GRACE_MS);
        search = {
          resolve: (move) => {
            clearTimeout(timeout);
            resolve(move);
          },
          reject: (error) => {
            clearTimeout(timeout);
            reject(error);
          },
        };
        const start = () => {
          worker.postMessage(`position fen ${fen}`);
          worker.postMessage(`go movetime ${movetimeMs}`);
        };
        if (ready) start();
        else waiting = start;
      });
    },

    quit() {
      stop("Stockfish was quit");
      worker.terminate();
    },
  };
}
