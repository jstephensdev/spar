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

/** The time a search to a set depth is expected to take, at most. */
const DEPTH_SEARCH_MS = 1000;

/** Scores beyond this, and forced mates, all count as this much, in centipawns. */
const MAX_SCORE = 2000;

/** A move the engine suggests, and how good it looks for the side to move, in centipawns. */
export type Candidate = { move: string; score: number };

type Search = {
  resolve: (move: string) => void;
  reject: (error: Error) => void;
  /** Given the engine's progress lines. */
  info?: (line: string) => void;
};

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
    if (word === "info") search?.info?.(String(data));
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

  /** Sends a search to the engine, and waits for the move it settles on. */
  function run(commands: string[], expectedMs: number, info?: Search["info"]): Promise<string> {
    if (stopped) return Promise.reject(stopped);
    if (search) return Promise.reject(new Error("Stockfish is already thinking"));

    const timeout = setTimeout(() => stop("Stockfish didn't answer"), expectedMs + GRACE_MS);

    return new Promise<string>((resolve, reject) => {
      search = { resolve, reject, info };
      const start = () => commands.forEach((command) => worker.postMessage(command));
      if (ready) start();
      else waiting = start;
    }).finally(() => clearTimeout(timeout));
  }

  /** The position after these moves, so that the engine sees repetitions coming. */
  const after = (moves: readonly string[]) =>
    ["position startpos", ...(moves.length ? ["moves", ...moves] : [])].join(" ");

  return {
    /** The best move in this position, such as "e2e4" or "e7e8q". */
    bestMove(fen: string, movetimeMs: number): Promise<string> {
      return run([`position fen ${fen}`, `go movetime ${movetimeMs}`], movetimeMs);
    },

    /** The best move after these ones. */
    bestMoveAfter(moves: readonly string[], movetimeMs: number): Promise<string> {
      return run([after(moves), `go movetime ${movetimeMs}`], movetimeMs);
    },

    /**
     * The best few moves after these ones, best first, looking this many moves
     * ahead. A search that's expected to take longer than usual says so.
     */
    async candidates(
      moves: readonly string[],
      {
        depth,
        count,
        expectedMs = DEPTH_SEARCH_MS,
      }: { depth: number; count: number; expectedMs?: number },
    ): Promise<Candidate[]> {
      // The latest, and so deepest, line for each place in the ranking.
      const ranked: Candidate[] = [];
      const best = await run(
        [`setoption name MultiPV value ${count}`, after(moves), `go depth ${depth}`],
        expectedMs,
        (line) => {
          const found = parseCandidate(line);
          if (found) ranked[found.rank - 1] = found.candidate;
        },
      );
      const listed = ranked.filter(Boolean);
      return listed.length ? listed : [{ move: best, score: 0 }];
    },

    quit() {
      stop("Stockfish was quit");
      worker.terminate();
    },
  };
}

/** A line such as "info depth 8 multipv 2 score cp -20 pv d2d4 d7d5". */
function parseCandidate(line: string) {
  // A bound is only part of an answer.
  if (line.includes("bound")) return undefined;
  const match = line.match(/ multipv (\d+) .*?score (cp|mate) (-?\d+) (?:.*? )?pv (\S+)/);
  if (!match) return undefined;
  const [, rank, kind, value, move] = match;
  const score =
    kind === "mate"
      ? Number(value) > 0
        ? MAX_SCORE
        : -MAX_SCORE
      : Math.max(-MAX_SCORE, Math.min(MAX_SCORE, Number(value)));
  return { rank: Number(rank), candidate: { move: move!, score } };
}
