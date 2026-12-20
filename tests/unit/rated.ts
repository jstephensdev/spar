import type { GameSetup } from "../../src/rating/ratedGame";

/** What a stored game was set up with, where a test doesn't care. */
export const SETUP: GameSetup = {
  mode: "warmup",
  playerRatingBefore: 1200,
  playerRdBefore: 350,
  botTargetRating: 1200,
  botRating: 1200,
  botRd: 150,
  botPolicyId: "multipv-softmax@1",
  seed: 7,
};
