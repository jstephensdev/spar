import { openGameRepository } from "../../src/storage/gameRepository";
import type { PlayerProfile } from "../../src/storage/profile";

/** Stores a rating, so that Spar starts past Welcome. */
export async function seedProfile(factory: IDBFactory, changes: Partial<PlayerProfile> = {}) {
  const games = await openGameRepository({ factory });
  await games.saveProfile({
    rating: 1200,
    rd: 350,
    volatility: 0.06,
    gamesPlayed: 0,
    ...changes,
  });
  games.close();
}
