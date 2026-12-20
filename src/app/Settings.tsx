import { useEffect, useId, useState, type ChangeEvent } from "react";
import { flushSync } from "react-dom";
import { BackupError, readBackup } from "../storage/backup";
import { difficultyOf } from "../rating/ratedGame";
import type { GameRecord } from "../storage/gameRecord";
import type { GameRepository } from "../storage/gameRepository";
import type { ImportResult } from "../storage/importPlan";
import type { Mode, PlayerProfile } from "../storage/profile";
import { downloadBackup, downloadPgn } from "./backupFiles";
import { DIFFICULTIES } from "./difficulties";
import { LimitDialog } from "./LimitDialog";
import { saveProblem } from "./saving";
import "./Settings.css";

type SettingsProps = {
  repository: Promise<GameRepository>;
  profile: PlayerProfile;
  onDifficulty: (mode: Mode) => void;
  /** What has gone wrong with storage. */
  problem?: string;
};

export function Settings({ repository, profile, onDifficulty, problem }: SettingsProps) {
  const [shownAt] = useState(Date.now);
  const difficulty = difficultyOf(profile, shownAt);
  const [message, setMessage] = useState<{ text: string; failed?: boolean }>();
  // An import waiting to hear whether old games may be left out.
  const [pending, setPending] = useState<{ games: GameRecord[]; removed: number }>();
  const inputId = useId();

  useEffect(() => {
    document.title = "Settings · Spar";
  }, []);

  const fail = (error: unknown, text: string) => {
    console.warn("Backup failed", error);
    setMessage({ text, failed: true });
  };

  async function exportGames(save: (games: GameRecord[]) => void) {
    setMessage(undefined);
    try {
      const games = await (await repository).listGames();
      if (games.length === 0) return setMessage({ text: "There are no finished games yet." });
      save(games);
    } catch (error) {
      fail(error, "Your saved games couldn't be loaded.");
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setMessage(undefined);
    try {
      const games = readBackup(await file.text());
      const { removed } = await (await repository).previewImport(games);
      if (removed) setPending({ games, removed });
      else await importGames(games);
    } catch (error) {
      fail(error, error instanceof BackupError ? error.message : saveProblem(error));
    }
    // So that choosing the same file again is noticed.
    input.value = "";
  }

  async function importGames(games: GameRecord[]) {
    try {
      setMessage({ text: describe(await (await repository).importGames(games)) });
    } catch (error) {
      fail(error, saveProblem(error));
    }
  }

  return (
    <div className="settings">
      <h2>Settings</h2>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <fieldset>
        <legend>Difficulty</legend>
        {(Object.keys(DIFFICULTIES) as Mode[]).map((mode) => (
          <label key={mode}>
            <input
              type="radio"
              name="difficulty"
              checked={mode === difficulty}
              onChange={() => onDifficulty(mode)}
            />
            {DIFFICULTIES[mode].name}: {DIFFICULTIES[mode].description}
          </label>
        ))}
      </fieldset>
      <p>Your games are kept in this browser. Save a backup to keep them safe.</p>
      <div className="settings-actions">
        <button type="button" onClick={() => void exportGames(downloadBackup)}>
          Save a backup
        </button>
        <button type="button" onClick={() => void exportGames(downloadPgn)}>
          Download for other chess apps
        </button>
      </div>
      <label htmlFor={inputId}>Restore a backup</label>
      <input id={inputId} type="file" accept=".json,application/json" onChange={chooseFile} />
      <p role="status">{!message?.failed && message?.text}</p>
      {message?.failed && (
        <p className="problem" role="alert">
          {message.text}
        </p>
      )}
      {pending && (
        <LimitDialog
          warning={`Spar keeps 1,000 games. Restoring these will leave out the oldest ${pending.removed}. Save a backup first to keep them.`}
          onExport={() => void exportGames(downloadBackup)}
          onContinue={() => {
            flushSync(() => setPending(undefined));
            void importGames(pending.games);
          }}
          onCancel={() => setPending(undefined)}
        />
      )}
    </div>
  );
}

function describe({ imported, skipped, removed }: ImportResult) {
  const games = (count: number) => (count === 1 ? "game" : "games");
  return [
    `Restored ${imported} ${games(imported)}.`,
    skipped > 0 && `Skipped ${skipped} already stored.`,
    removed > 0 &&
      `${removed} older ${games(removed)} ${removed === 1 ? "wasn't" : "weren't"} kept.`,
  ]
    .filter(Boolean)
    .join(" ");
}
