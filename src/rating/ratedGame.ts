import type { Color } from "chess.js";
import { POLICY_ID } from "../engine/botPolicy";
import type { Outcome } from "../game/rules";
import type { Mode, PlayerProfile } from "../storage/profile";
import { afterBreak, isSettling, rate } from "./glicko2";

/** What's settled when a game starts, and stored with it (BOT-08, RATING-08). */
export type GameSetup = {
  mode: Mode;
  playerRatingBefore: number;
  playerRdBefore: number;
  botTargetRating: number;
  botRating: number;
  botRd: number;
  botPolicyId: string;
  seed: number;
};

/** What a finished game says about the player. */
export type FinishedGame = GameSetup & { playerColor: Color; outcome: Outcome; endedAt: number };

/** How far above the player each difficulty aims (BOT-05). */
const OFFSETS: Record<Mode, number> = { warmup: 0, spar: 75, challenge: 175 };
const LOWEST_TARGET = 400;
const HIGHEST_TARGET = 2800;
/** How unsure the bot's rating is, now that it's been calibrated (RATING-07). */
const BOT_RD = 50;

/** The rating before a game and after it. */
export type RatingChange = { before: number; after: number; settling: boolean };

/** The chosen difficulty, or else one that suits how well the level is known (FLOW-05). */
export function difficultyOf(profile: PlayerProfile, now: number): Mode {
  const today = afterBreak(profile, now - (profile.lastPlayedAt ?? now));
  return profile.mode ?? (isSettling(today) ? "warmup" : "spar");
}

export function setupGame(profile: PlayerProfile, now: number, seed: number): GameSetup {
  const today = afterBreak(profile, now - (profile.lastPlayedAt ?? now));
  const mode = difficultyOf(profile, now);
  const aim = Math.round(today.rating + OFFSETS[mode]);
  const target = Math.min(HIGHEST_TARGET, Math.max(LOWEST_TARGET, aim));
  return {
    mode,
    playerRatingBefore: today.rating,
    playerRdBefore: today.rd,
    botTargetRating: target,
    // The rating is the target, as calibration matched the settings to ratings. At 2200 it
    // didn't, so the bot plays stronger than this says (BOT-10, adaptive-bot spec).
    botRating: target,
    botRd: BOT_RD,
    botPolicyId: POLICY_ID,
    seed,
  };
}

/** The player's profile once this game is counted (RATING-03). */
export function profileAfter(game: FinishedGame, profile: PlayerProfile): PlayerProfile {
  const { outcome, playerColor } = game;
  const score = outcome.kind === "draw" ? 0.5 : outcome.winner === playerColor ? 1 : 0;
  const before = {
    rating: game.playerRatingBefore,
    rd: game.playerRdBefore,
    volatility: profile.volatility,
  };
  return {
    ...profile,
    ...rate(before, [{ rating: game.botRating, rd: game.botRd, score }]),
    gamesPlayed: profile.gamesPlayed + 1,
    lastPlayedAt: game.endedAt,
  };
}
