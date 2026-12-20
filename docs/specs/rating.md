# Rating

Milestone 5 · Prefix `RATING`

Track the player's strength with Glicko-2, starting from a plain-language guess.

## Acceptance criteria
- **RATING-01** Before anything else, the player picks a starting level in plain words. They're never asked for a number, or shown one while choosing:

  | Option | Starting rating |
  |---|---|
  | "I'm learning how the pieces move" | 800 |
  | "I play casually" | 1200 |
  | "I play regularly or in a club" | 1600 |
  | "Not sure" | 1000 |

- **RATING-02** A new rating starts with a rating deviation (RD) of 350 and a volatility of 0.06.
- **RATING-03** After every finished game, whatever the outcome, the rating, RD and volatility are updated with Glicko-2 (τ = 0.5), using the bot's rating and RD as the opponent's.
- **RATING-04** The implementation reproduces the worked example in Mark Glickman's *Example of the Glicko-2 system*, to within rounding.
- **RATING-05** Before a new game, RD increases for each full day (24 hours) since the last game, up to 350.
- **RATING-06** A rating is still settling while RD is above 110. Until then it's shown, and read by screen readers, with "still finding your level", as in "Rating: 1200 · still finding your level".
- **RATING-07** The bot's RD is 150 before calibration and 50 after.
- **RATING-08** Each game stores the player's rating and RD before it, and their rating after it.
- **RATING-09** A rating is shown as a whole number, and never goes below 100.

## Out of scope
A rating history chart; separate ratings per mode.

## Notes
- Pure functions in `rating/glicko2.ts`. Each game is one rating period.
- Inactivity, on the Glicko-2 scale: `φ' = √(φ² + σ² · days)`.
- With RD 350, early games move the rating about 150–200 points each, so a wrong starting guess corrects itself within 5–10 games.
