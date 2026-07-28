/**
 * JSON backup helpers — pure (no DOM), so they are verifiable in node.
 * Validation delegates to the contract's isValidAppData; the store's
 * replaceAllData would no-op on invalid data anyway, but pre-validating
 * here lets the UI show a real error message.
 */
import type { AppData } from '../../lib/types';
import { isValidAppData } from '../../lib/storage';

/** Pretty-printed full AppData snapshot. */
export function serializeBackup(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

/** e.g. "bujeet-backup-2026-07-28.json" (local date). */
export function backupFilename(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `bujeet-backup-${y}-${m}-${d}.json`;
}

export type BackupParseResult =
  | { ok: true; data: AppData }
  | { ok: false; error: string };

/** Parse + validate user-supplied backup text. Never throws. */
export function parseBackup(text: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  if (!isValidAppData(parsed)) {
    return {
      ok: false,
      error: 'That JSON is not a Bujeet backup (unexpected shape or schema version).',
    };
  }
  return { ok: true, data: parsed };
}
