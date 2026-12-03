import type {
  AppSettings,
  CloudSyncPayload,
  StudyLog,
  SyncTombstone,
  Word,
  WordList,
} from '../types';

const TOMBSTONE_RETENTION_MS = 180 * 24 * 60 * 60 * 1000; // 180 days

export interface MergeResult {
  merged: CloudSyncPayload;
  localChanged: boolean;
  remoteChanged: boolean;
}

function logKey(log: StudyLog): string {
  return `${log.timestamp}|${log.listId}|${log.mode}|${log.correct}|${log.wrong}`;
}

function canonicalPayloadFingerprint(payload: CloudSyncPayload): string {
  const sortedLists = [...payload.lists].sort((a, b) => a.id.localeCompare(b.id));
  const sortedWords = [...payload.words].sort((a, b) => a.id.localeCompare(b.id));
  const sortedLogs = [...payload.studyLogs]
    .map(({ id: _omit, ...rest }) => rest)
    .sort((a, b) => logKey(a).localeCompare(logKey(b)));
  const sortedTombstones = [...payload.tombstones].sort((a, b) => a.id.localeCompare(b.id));

  return JSON.stringify({
    lists: sortedLists,
    words: sortedWords,
    studyLogs: sortedLogs,
    tombstones: sortedTombstones,
    settings: payload.settings ?? null,
  });
}

function mergeTombstones(
  local: SyncTombstone[],
  remote: SyncTombstone[],
  now: number
): Map<string, SyncTombstone> {
  const map = new Map<string, SyncTombstone>();
  const cutoff = now - TOMBSTONE_RETENTION_MS;

  for (const t of [...local, ...remote]) {
    if (!t || !t.id || typeof t.deletedAt !== 'number') continue;
    if (t.deletedAt < cutoff) continue;
    const prev = map.get(t.id);
    if (!prev || t.deletedAt > prev.deletedAt) {
      map.set(t.id, t);
    }
  }
  return map;
}

function mergeById<T extends { id: string; updatedAt: number }>(
  localItems: T[],
  remoteItems: T[],
  tombstones: Map<string, SyncTombstone>
): T[] {
  const map = new Map<string, T>();

  for (const item of localItems) {
    if (!item || !item.id) continue;
    map.set(item.id, item);
  }

  for (const item of remoteItems) {
    if (!item || !item.id) continue;
    const existing = map.get(item.id);
    if (!existing || (item.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
      map.set(item.id, item);
    }
  }

  const result: T[] = [];
  for (const item of map.values()) {
    const tomb = tombstones.get(item.id);
    if (tomb && tomb.deletedAt >= (item.updatedAt ?? 0)) {
      continue;
    }
    result.push(item);
  }

  return result;
}

function mergeSettings(
  localSettings: Partial<AppSettings> | undefined,
  remoteSettings: Partial<AppSettings> | undefined,
  validListIds: Set<string>,
  fallbackListId: string | null
): Partial<AppSettings> | undefined {
  if (!localSettings && !remoteSettings) return undefined;
  const localUpdated = localSettings?.updatedAt ?? 0;
  const remoteUpdated = remoteSettings?.updatedAt ?? 0;

  const chosen: Partial<AppSettings> =
    remoteSettings && remoteUpdated > localUpdated
      ? { ...(localSettings ?? {}), ...remoteSettings }
      : { ...(remoteSettings ?? {}), ...(localSettings ?? {}) };

  const activeListId =
    chosen.activeListId && validListIds.has(chosen.activeListId)
      ? chosen.activeListId
      : fallbackListId;

  return {
    ...chosen,
    id: 'default',
    activeListId,
  };
}

export function isValidCloudPayload(raw: unknown): raw is CloudSyncPayload {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return Array.isArray(obj.lists) && Array.isArray(obj.words);
}

/**
 * Merges a local IndexedDB snapshot with a remote Google Drive snapshot.
 * - Uses last-write-wins per list/word via `updatedAt`.
 * - Propagates deletions reliably via `tombstones`.
 * - Deduplicates study logs cleanly.
 */
export function mergeSyncPayloads(
  local: CloudSyncPayload,
  remote: CloudSyncPayload | null
): MergeResult {
  const now = Date.now();

  if (!remote) {
    return {
      merged: {
        ...local,
        updatedAt: now,
      },
      localChanged: false,
      remoteChanged: true,
    };
  }

  const tombstonesMap = mergeTombstones(
    local.tombstones ?? [],
    remote.tombstones ?? [],
    now
  );

  const mergedLists: WordList[] = mergeById(
    local.lists ?? [],
    remote.lists ?? [],
    tombstonesMap
  ).sort((a, b) => a.createdAt - b.createdAt);

  const validListIds = new Set(mergedLists.map((l) => l.id));

  const mergedWords: Word[] = mergeById(
    local.words ?? [],
    remote.words ?? [],
    tombstonesMap
  ).filter((w) => validListIds.has(w.listId));

  const logsMap = new Map<string, StudyLog>();
  for (const log of [...(local.studyLogs ?? []), ...(remote.studyLogs ?? [])]) {
    if (!log || !log.listId) continue;
    if (!validListIds.has(log.listId)) continue;
    const listTomb = tombstonesMap.get(log.listId);
    if (listTomb && listTomb.deletedAt >= log.timestamp) continue;
    const { id: _omit, ...cleanLog } = log;
    const key = logKey(cleanLog);
    if (!logsMap.has(key)) {
      logsMap.set(key, cleanLog);
    }
  }
  const mergedLogs = Array.from(logsMap.values()).sort((a, b) => a.timestamp - b.timestamp);

  const mergedSettings = mergeSettings(
    local.settings,
    remote.settings,
    validListIds,
    mergedLists[0]?.id ?? null
  );

  const merged: CloudSyncPayload = {
    appName: 'Kelime Kitabı',
    schemaVersion: 1,
    updatedAt: now,
    lists: mergedLists,
    words: mergedWords,
    studyLogs: mergedLogs,
    tombstones: Array.from(tombstonesMap.values()),
    settings: mergedSettings,
  };

  const mergedFp = canonicalPayloadFingerprint(merged);
  const localFp = canonicalPayloadFingerprint(local);
  const remoteFp = canonicalPayloadFingerprint({
    ...remote,
    tombstones: remote.tombstones ?? [],
    studyLogs: remote.studyLogs ?? [],
  });

  return {
    merged,
    localChanged: mergedFp !== localFp,
    remoteChanged: mergedFp !== remoteFp,
  };
}
