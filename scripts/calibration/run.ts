import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";
import { Chess } from "chess.js";
import { POLICY_ID } from "../../src/engine/botPolicy";
import { seededRandom } from "../../src/engine/random";
import { createStockfish, type Candidate } from "../../src/engine/stockfish";
import { settingsFor } from "../../src/engine/strength";
import { weakenedBot } from "../../src/engine/weakenedBot";
import { anchorOffsets, fitRatings, moveLoss, outOfOrder, type Result } from "./maths";
import { playMatch, type Mover } from "./match";
import { nodeEngine } from "./nodeEngine";
import { LEVELS, remaining, schedule, type Match } from "./schedule";
import { resultsFile } from "./store";

const FOLDER = "calibration-results";
/** How long Stockfish's limited strength gets for a move. */
const ANCHOR_MS = 3000;
/** How far ahead the search that scores moves for BOT-09 looks. */
const JUDGE_DEPTH = 10;
/** Scoring rates every legal move at once, on a busy machine, so it's allowed far longer. */
const JUDGE_MS = 60_000;
/** The level whose games supply the positions for BOT-09. */
const POSITION_LEVEL = 1600;

/** One bot player, with an engine of its own so that nothing leaks to the other side. */
function botPlayer() {
  const worker = nodeEngine();
  const bot = weakenedBot(worker);
  return {
    newGame: () => worker.postMessage("ucinewgame"),
    mover:
      (targetRating: number, seed: number): Mover =>
      async (moves) => {
        const rng = seededRandom(seed, moves.length);
        return (await bot.chooseMove({ moves: [...moves], targetRating, rng })).move;
      },
    quit: () => bot.quit(),
  };
}

function anchorPlayer() {
  const worker = nodeEngine();
  const engine = createStockfish(worker);
  worker.postMessage("setoption name UCI_LimitStrength value true");
  return {
    newGame: () => worker.postMessage("ucinewgame"),
    mover(elo: number): Mover {
      return (moves) => {
        worker.postMessage(`setoption name UCI_Elo value ${elo}`);
        return engine.bestMoveAfter(moves, ANCHOR_MS);
      };
    },
    quit: () => engine.quit(),
  };
}

/** What one of the parallel workers plays matches with. */
function table() {
  const bots = { w: botPlayer(), b: botPlayer() };
  const anchor = anchorPlayer();

  function seat(color: "w" | "b", player: string, seed: number): Mover {
    const [kind, level] = player.split("-");
    return kind === "bot" ? bots[color].mover(Number(level), seed) : anchor.mover(Number(level));
  }

  return {
    play({ white, black, seed }: Match) {
      [bots.w, bots.b, anchor].forEach((player) => player.newGame());
      return playMatch(seat("w", white, seed), seat("b", black, seed));
    },
    quit: () => [bots.w, bots.b, anchor].forEach((player) => player.quit()),
  };
}

/** Does every item, several at a time, each worker with its own tools. */
async function inParallel<Item, Tools extends { quit: () => void }>(
  items: readonly Item[],
  workers: number,
  tools: () => Tools,
  task: (tools: Tools, item: Item, index: number) => Promise<void>,
) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(workers, items.length) }, async () => {
      const own = tools();
      try {
        while (next < items.length) {
          const index = next++;
          await task(own, items[index]!, index);
        }
      } finally {
        own.quit();
      }
    }),
  );
}

/** The games already played, from one file of results. */
function load(file: string): (Result & { id: string })[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return []; // A blank line, or the last of a run that was cut off.
      }
    });
}

async function playAll(matches: readonly Match[], workers: number): Promise<Result[]> {
  const setup = { bot: JSON.stringify([POLICY_ID, LEVELS.map(settingsFor)]), anchorMs: ANCHOR_MS };
  const fileFor = (match: Match) => `${FOLDER}/${resultsFile(match, setup)}`;
  const files = [...new Set(matches.map(fileFor))];
  const saved = files.flatMap(load);

  const todo = remaining(matches, new Set(saved.map(({ id }) => id)));
  console.log(`${matches.length} games, ${matches.length - todo.length} already played.`);
  // So that a cut-off line isn't joined to the next.
  for (const file of files.filter(existsSync)) appendFileSync(file, "\n");

  const started = Date.now();
  let played = 0;
  await inParallel(todo, workers, table, async (own, match) => {
    const { id, white, black } = match;
    const result = { id, white, black, score: await own.play(match) };
    appendFileSync(fileFor(match), `${JSON.stringify(result)}\n`);
    saved.push(result);
    played += 1;
    if (played % 50 === 0 || played === todo.length) {
      const left = ((Date.now() - started) / played) * (todo.length - played);
      console.log(
        `Played ${played} of ${todo.length}. About ${Math.ceil(left / 60_000)} min left.`,
      );
    }
  });

  const wanted = new Set(matches.map(({ id }) => id));
  return saved.filter(({ id }) => wanted.has(id));
}

/** Positions from all stages of the bot's own games, the same on every run. */
async function positions(count: number, workers: number): Promise<string[][]> {
  const found: string[][][] = [];
  const perGame = 10;
  const games = Array.from({ length: Math.ceil(count / perGame) }, (_, i) => i);
  await inParallel(games, workers, botPlayer, async (bot, seed) => {
    bot.newGame();
    const game: string[] = [];
    const move = bot.mover(POSITION_LEVEL, seed);
    await playMatch(
      async (moves) => {
        const chosen = await move(moves);
        game.push(chosen);
        return chosen;
      },
      async (moves) => {
        const chosen = await move(moves);
        game.push(chosen);
        return chosen;
      },
      { maxPlies: 80 },
    );
    // Spread through the game, leaving out the position it ended in.
    const step = Math.max(1, Math.floor(game.length / perGame));
    found[seed] = Array.from({ length: perGame }, (_, i) => game.slice(0, i * step)).filter(
      (moves) => moves.length < game.length,
    );
  });
  return found.flat().slice(0, count);
}

/** The average loss per move of each level, in centipawns (BOT-09). */
async function losses(count: number, workers: number): Promise<Record<number, number>> {
  const set = await positions(count, workers);
  console.log(`Scoring ${set.length} positions.`);

  const scored: Candidate[][] = [];
  const judge = () => {
    const engine = createStockfish(nodeEngine());
    return { engine, quit: () => engine.quit() };
  };
  await inParallel(set, workers, judge, async ({ engine }, moves, i) => {
    const chess = new Chess();
    for (const move of moves) {
      chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
    }
    const all = chess.moves().length;
    const search = { depth: JUDGE_DEPTH, count: all, expectedMs: JUDGE_MS };
    scored[i] = await engine.candidates(moves, search);
  });

  const average: Record<number, number> = {};
  await inParallel(LEVELS, workers, botPlayer, async (bot, level) => {
    let total = 0;
    for (const [i, moves] of set.entries()) {
      bot.newGame();
      total += moveLoss(scored[i]!, await bot.mover(level, i)(moves));
    }
    average[level] = total / set.length;
  });
  return average;
}

function report(results: readonly Result[], loss: Record<number, number>): string {
  const anchors = Object.fromEntries(LEVELS.map((level) => [`stockfish-${level}`, level]));
  const fitted = fitRatings(results, anchors);
  const ratings = Object.fromEntries(
    LEVELS.map((level) => [level, Math.round(fitted[`bot-${level}`]!)]),
  );
  const draws = results.filter(({ score }) => score === 0.5).length;

  const problems = (byLevel: Record<number, number>, what: string) =>
    outOfOrder(byLevel).map(([low, high]) => `  ${what}: ${high} isn't stronger than ${low}`);
  const found = [
    ...problems(ratings, "rating (BOT-10)"),
    ...problems(
      Object.fromEntries(LEVELS.map((level) => [level, -loss[level]!])),
      "loss per move (BOT-09)",
    ),
  ];

  const offsets = Object.entries(anchorOffsets(results));
  const average = offsets.reduce((sum, [, offset]) => sum + offset, 0) / offsets.length;
  const agreement = offsets.map(([elo, offset]) => {
    const short = Math.round(offset - average);
    return `  ${elo}: ${Math.abs(short)} ${short > 0 ? "weaker" : "stronger"} than its name`;
  });

  return [
    `Games: ${results.length}, of which ${draws} drawn.`,
    "",
    "Level  Measured rating  Average loss per move",
    ...LEVELS.map(
      (level) =>
        `${String(level).padStart(5)}  ${String(ratings[level]).padStart(15)}  ${loss[level]!.toFixed(0).padStart(21)}`,
    ),
    "",
    found.length
      ? `Out of order:\n${found.join("\n")}`
      : "Every level is stronger than the one below.",
    "",
    "Stockfish's levels, compared with each other (all near 0 if they agree):",
    ...agreement,
  ].join("\n");
}

/** The whole calibration. `--games` is per pairing: fewer gives a rough, quick run. */
export async function calibrate(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      games: { type: "string", default: "150" },
      "anchor-games": { type: "string", default: "50" },
      positions: { type: "string", default: "400" },
    },
  });
  const games = Number(values.games);
  const anchorGames = Math.min(games, Number(values["anchor-games"]));
  const count = Number(values.positions);
  if (!(games > 0) || !(anchorGames > 0) || !(count > 0)) {
    throw new Error("--games, --anchor-games and --positions must be above 0");
  }

  mkdirSync(FOLDER, { recursive: true });
  const workers = Math.max(1, Math.min(8, availableParallelism() - 2));
  const results = await playAll(schedule(games, anchorGames), workers);
  const summary = report(results, await losses(count, workers));
  writeFileSync(`${FOLDER}/summary.txt`, `${summary}\n`);
  console.log(`\n${summary}\n\nSaved to ${FOLDER}/summary.txt`);
}
