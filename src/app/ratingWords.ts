import { afterBreak, isSettling } from "../rating/glicko2";
import type { PlayerProfile } from "../storage/profile";

/** The rating as it stands today, in words (RATING-05, RATING-06, RATING-09). */
export function ratingToday(profile: PlayerProfile, now: number): string {
  const today = afterBreak(profile, now - (profile.lastPlayedAt ?? now));
  const settling = isSettling(today) ? " · still finding your level" : "";
  return `${Math.round(today.rating)}${settling}`;
}
