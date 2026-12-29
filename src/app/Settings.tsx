import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { flushSync } from "react-dom";
import {
  BACKUP_TOO_BIG,
  BackupError,
  MAX_BACKUP_BYTES,
  readBackup,
  type Backup,
} from "../storage/backup";
import { difficultyOf } from "../rating/ratedGame";
import type { GameRecord } from "../storage/gameRecord";
import type { GameRepository } from "../storage/gameRepository";
import type { ImportResult } from "../storage/importPlan";
import type { Mode, PlayerProfile } from "../storage/profile";
import { downloadBackup, downloadPgn } from "./backupFiles";
import { DIFFICULTIES } from "./difficulties";
import { InstallSuggestion } from "./InstallSuggestion";
import { LimitDialog } from "./LimitDialog";
import type { PwaState } from "./pwa";
import { ratingToday } from "./ratingWords";
import { saveProblem } from "./saving";
import "./Settings.css";

type SettingsProps = {
  repository: Promise<GameRepository>;
  profile: PlayerProfile;
  onDifficulty: (mode: Mode) => void;
  /** Adds a backup's games, and takes on its rating and difficulty. */
  onRestore: (backup: Backup) => Promise<ImportResult>;
  /** What has gone wrong with storage. */
  problem?: string;
  /** How Spar can be installed, if it isn't yet. */
  install?: PwaState["install"];
};

export function Settings({
  repository,
  profile,
  onDifficulty,
  onRestore,
  problem,
  install,
}: SettingsProps) {
  const [shownAt] = useState(Date.now);
  const difficulty = difficultyOf(profile, shownAt);
  const [message, setMessage] = useState<{ text: string; failed?: boolean }>();
  // An import waiting to hear whether old games may be left out.
  const [pending, setPending] = useState<{ backup: Backup; removed: number }>();
  const inputId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const messageArea = useRef<HTMLDivElement>(null);

  // It's at the foot of the page, which on a small phone is off the screen.
  useEffect(() => {
    if (message) messageArea.current?.scrollIntoView?.({ block: "nearest" });
  }, [message]);

  useEffect(() => {
    document.title = "Settings · Spar";
  }, []);

  const fail = (error: unknown, text: string) => {
    console.warn("Backup failed", error);
    setMessage({ text, failed: true });
  };

  /** A backup of these, with the rating as it's stored now (STORE-05). */
  async function saveBackup(games: GameRecord[]) {
    const stored = await repository
      .then((opened) => opened.getProfile())
      .catch((error: unknown) => void console.warn("Storage failed", error));
    downloadBackup(games, stored ?? profile);
  }

  async function exportGames(save: (games: GameRecord[]) => unknown) {
    setMessage(undefined);
    try {
      const games = await (await repository).listGames();
      if (games.length === 0) return setMessage({ text: "There are no finished games yet." });
      await save(games);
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
      if (file.size > MAX_BACKUP_BYTES) throw new BackupError(BACKUP_TOO_BIG);
      const backup = readBackup(await file.text());
      const { removed } = await (await repository).previewImport(backup.games);
      if (removed) setPending({ backup, removed });
      else await restore(backup);
    } catch (error) {
      fail(error, error instanceof BackupError ? error.message : saveProblem(error));
    }
    // So that choosing the same file again is noticed.
    input.value = "";
  }

  async function restore(backup: Backup) {
    try {
      const counts = await onRestore(backup);
      setMessage({ text: describe(counts, backup) });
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
      {install && <InstallSuggestion install={install} />}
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
      <p>
        Spar keeps your last 1,000 games in this browser. To get them out, use these buttons. A
        backup is the file you can restore into Spar later. The other download is a PGN file for
        other chess apps, and Spar can't restore it.
      </p>
      <div className="settings-actions">
        <button type="button" onClick={() => void exportGames(saveBackup)}>
          Save a backup
        </button>
        <button type="button" onClick={() => void exportGames(downloadPgn)}>
          Download for other chess apps
        </button>
      </div>
      <label htmlFor={inputId}>Restore a backup</label>
      <input
        ref={fileInput}
        id={inputId}
        type="file"
        accept=".json,application/json"
        onChange={chooseFile}
      />
      <div ref={messageArea}>
        <p role="status">{!message?.failed && message?.text}</p>
        {message?.failed && (
          <p className="problem" role="alert">
            {message.text}
          </p>
        )}
      </div>
      {pending && (
        <LimitDialog
          warning={`Spar keeps 1,000 games. Restoring these will leave out the oldest ${pending.removed}. Save a backup first to keep them.`}
          onExport={() => void exportGames(saveBackup)}
          onContinue={() => {
            flushSync(() => setPending(undefined));
            void restore(pending.backup);
          }}
          onCancel={() => {
            // Close first: the control can't take focus while the dialog is open.
            flushSync(() => setPending(undefined));
            fileInput.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function describe({ imported, skipped, removed }: ImportResult, { profile }: Backup) {
  const games = (count: number) => (count === 1 ? "game" : "games");
  return [
    `Restored ${imported} ${games(imported)}.`,
    skipped > 0 && `Skipped ${skipped} already stored.`,
    removed > 0 &&
      `${removed} older ${games(removed)} ${removed === 1 ? "wasn't" : "weren't"} kept.`,
    // The settling words end without a full stop on Home, so one is added here.
    `Your rating is now ${ratingToday(profile, Date.now())}.`,
  ]
    .filter(Boolean)
    .join(" ");
}
