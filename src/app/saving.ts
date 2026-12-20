/** What the player is told when storage lets them down (STORE-11, STORE-15). */
import { SaveRefusedError } from "../storage/gameRepository";

export const LOAD_FAILED = "Your saved games couldn't be loaded.";
export const RATING_NOT_SAVED = "Your rating couldn't be saved.";
export const DIFFICULTY_NOT_SAVED = "Your difficulty couldn't be saved.";

export function saveProblem(error: unknown): string {
  if (error instanceof SaveRefusedError) return "Not saved: another tab has changed your games.";
  if (error instanceof DOMException && error.name === "QuotaExceededError") {
    return "Not saved: your device is out of storage space.";
  }
  return "Your game couldn't be saved.";
}
