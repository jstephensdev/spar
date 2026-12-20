import { fileDate, makeBackup, toPgnFile } from "../storage/backup";
import type { GameRecord } from "../storage/gameRecord";

/** Offers this text as a file to save. */
function download(name: string, type: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  // Not at once, as some browsers are still reading it.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export function downloadBackup(games: readonly GameRecord[]) {
  download(`spar-backup-${fileDate(Date.now())}.json`, "application/json", makeBackup(games));
}

export function downloadPgn(games: readonly GameRecord[]) {
  download(`spar-games-${fileDate(Date.now())}.pgn`, "application/x-chess-pgn", toPgnFile(games));
}
