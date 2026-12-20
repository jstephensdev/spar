# Storage

Milestone 4 · Prefix `STORE`

Keep the player's games and profile in the browser, with a way to back them up.

## Acceptance criteria
- **STORE-01** A game in progress is saved after every move, from the player's first move. Before that, nothing is saved.
- **STORE-02** A finished game is saved with its outcome, end time and full move record, and with its ratings `[M5]`. It and the player's new rating are saved together, and only once: saving it as finished again changes neither. `[M5]`
- **STORE-03** At most one game is in progress at a time.
- **STORE-04** Finished games can be listed newest first.
- **STORE-05** The player can export all finished games as one JSON file, with their rating and chosen difficulty `[M5]`. A game in progress isn't exported.
- **STORE-06** The player can import an exported file. Games already stored (same ID) are skipped, and the player is told how many were imported and skipped, and what their rating is now `[M5]`.
- **STORE-07** The player can export all finished games as one PGN file, with clock times.
- **STORE-08** Spar asks the browser for persistent storage the first time it saves a game in a visit.
- **STORE-09** A storage schema upgrade keeps all existing data, from any older version.
- **STORE-10** If an upgrade is blocked because Spar is open in another tab, the player is told to close it or reload.
- **STORE-11** If saving or loading games or the rating fails, the player is told, and play carries on. A rating that can't be loaded or saved lasts for that visit, and a stored one isn't overwritten. `[M5]` If storage is full, the message says the device is out of storage space; no stored game is removed to make room. The message goes once a save succeeds.
- **STORE-12** Spar keeps at most 1,000 finished games. Saving one more removes the oldest; the player's rating and profile are unaffected.
- **STORE-13** No game is removed without the player first being prompted to export. Starting a new game with 1,000 finished games stored says that finishing it will remove the oldest, and offers to export, continue or cancel. Exporting leaves the choice open.
- **STORE-14** An import that would take the total past 1,000 keeps the newest 1,000, after the same prompt. The player is told how many games weren't kept. A game in progress counts toward the total.
- **STORE-15** Saving a second game in progress, or saving a finished game as in progress again (as two open tabs could), is refused, and the player is told.
- **STORE-16** A file that isn't a Spar backup, is damaged, is over 50 MB, holds more than 1,000 games, or comes from an older `[M5]` or newer version imports nothing, and the player is told why. Only the fields Spar stores are imported; any others in the file are dropped.
- **STORE-17** Restoring a backup replaces the player's rating and chosen difficulty with the backup's, even if the backup is older. `[M5]`

## Out of scope
Deleting games by hand; syncing across devices.

## Notes
- Plain IndexedDB, no wrapper library, behind this interface:

  ```ts
  interface GameRepository {
    saveGame(game: GameRecord): Promise<void>;
    getGame(id: string): Promise<GameRecord | undefined>;
    listGames(): Promise<GameRecord[]>;   // finished, newest first
    getInProgressGame(): Promise<GameRecord | undefined>;
    deleteGame(id: string): Promise<void>;
    getProfile(): Promise<PlayerProfile | undefined>;        // [M5]
    saveProfile(profile: PlayerProfile): Promise<void>;       // [M5]
    finishGame(game: GameRecord, profile: PlayerProfile): Promise<void>;  // [M5]
    // Replaces the profile too, together with the games, if one is given. [M5]
    importGames(games: GameRecord[], profile?: PlayerProfile): Promise<{ imported: number; skipped: number; removed: number }>;
  }
  ```

- Data model (`Color` and `Outcome` are in [Game rules](game-rules.md)):

  ```ts
  type Mode = "warmup" | "spar" | "challenge";

  interface GameBase {
    id: string;                 // uuid
    startedAt: number;          // epoch ms
    playerColor: Color;
    timeControl: { initialMs: number; incrementMs: number };  // 900000, 0
    pgn: string;                // moves, yours with [%clk h:mm:ss] rounded up
    clockLeftMs: number;        // your exact time left
    // Set when the game starts. [M5]
    mode: Mode;
    playerRatingBefore: number;
    playerRdBefore: number;
    botTargetRating: number;
    botRating: number;
    botRd: number;
    botPolicyId: string;
    seed: number;
  }

  type GameRecord =
    | (GameBase & { status: "in-progress" })
    | (GameBase & { status: "finished"; endedAt: number; outcome: Outcome; playerRatingAfter?: number });

  // [M5]
  interface PlayerProfile {
    rating: number;
    rd: number;
    volatility: number;
    gamesPlayed: number;
    mode?: Mode;               // chosen difficulty; unset until picked
    lastPlayedAt?: number;
  }
  ```

- Object stores: `games` (key `id`; indexes `endedAt` and `status`) and `profile` (one record, key `"me"`), which milestone 5 adds as an upgrade `[M5]`.
- **IndexedDB pitfalls:**
  - Wrap requests in one small Promise helper.
  - Run migrations as an ordered list, one step per version; never edit an old step.
  - Inside a transaction, only `await` IndexedDB requests. Awaiting anything else lets the transaction commit early.
  - Handle `onblocked` and `onversionchange` (STORE-10).
- Test against `fake-indexeddb`.
- A backup is `{ app: "spar", version: 2, profile: PlayerProfile, games: GameRecord[] }`. `[M5]`
