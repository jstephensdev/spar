import { stockfishBot } from "../engine/botPolicy";
import { ENGINE_URL, type EngineWorker } from "../engine/stockfish";
import { Play } from "./Play";

// A Worker has all of EngineWorker, but TypeScript types its events more narrowly.
const createBot = () => stockfishBot(new Worker(ENGINE_URL) as EngineWorker);

export function App() {
  return (
    <main>
      <header>
        <h1>Spar</h1>
        {/* A new tab, so that reading it doesn't lose the game. */}
        <a href="/credits.html" target="_blank" rel="noopener">
          Credits and licenses <span className="visually-hidden">(opens in a new tab)</span>
        </a>
      </header>
      <Play createBot={createBot} />
    </main>
  );
}
