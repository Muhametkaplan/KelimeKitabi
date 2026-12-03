import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applySyncedSnapshot,
  exportSyncSnapshot,
  subscribeLocalChanges,
} from '../db/database';
import type { GoogleUserProfile, SyncStatus } from '../types';
import {
  GoogleAuthCancelledError,
  GoogleAuthExpiredError,
  consumeOAuthRedirectCallback,
  downloadDriveSyncFile,
  fetchGoogleUserProfile,
  findDriveSyncFile,
  getGoogleClientId,
  hasBuiltInGoogleClientId,
  isIosStandalonePwa,
  isNativeCapacitor,
  requestGoogleAccessToken,
  revokeGoogleToken,
  saveManualGoogleClientId,
  uploadDriveSyncFile,
} from './googleDrive';
import { mergeSyncPayloads } from './merge';

const STORAGE_KEY = 'kelime_kitabi_google_sync_state';
const AUTO_SYNC_DEBOUNCE_MS = 2500;
const VISIBILITY_SYNC_INTERVAL_MS = 60_000;

interface StoredSyncState {
  connected: boolean;
  accessToken: string | null;
  expiresAt: number;
  user: GoogleUserProfile | null;
  driveFileId: string | null;
  lastSyncedAt: number | null;
  hasPendingChanges: boolean;
}

const EMPTY_STATE: StoredSyncState = {
  connected: false,
  accessToken: null,
  expiresAt: 0,
  user: null,
  driveFileId: null,
  lastSyncedAt: null,
  hasPendingChanges: false,
};

function loadStoredState(): StoredSyncState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredSyncState>;
    return {
      ...EMPTY_STATE,
      ...parsed,
    };
  } catch {
    return EMPTY_STATE;
  }
}

function persistState(state: StoredSyncState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export interface CloudSyncController {
  status: SyncStatus;
  isConnected: boolean;
  user: GoogleUserProfile | null;
  lastSyncedAt: number | null;
  hasPendingChanges: boolean;
  errorMessage: string | null;
  clientId: string;
  hasBuiltInClientId: boolean;
  isNativeAndroid: boolean;
  connect: () => Promise<void>;
  syncNow: () => Promise<void>;
  disconnect: () => Promise<void>;
  setManualClientId: (id: string) => void;
}

export function useCloudSync(onNotify: (msg: string) => void): CloudSyncController {
  const [stored, setStored] = useState<StoredSyncState>(() => loadStoredState());
  const [clientId, setClientId] = useState<string>(() => getGoogleClientId());
  const [status, setStatus] = useState<SyncStatus>(() => {
    const init = loadStoredState();
    if (!init.connected) return 'idle';
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
    if (!init.accessToken || Date.now() >= init.expiresAt) return 'needs_reconnect';
    return 'synced';
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const storedRef = useRef<StoredSyncState>(stored);
  const clientIdRef = useRef<string>(clientId);
  const statusRef = useRef<SyncStatus>(status);
  const syncInFlightRef = useRef<boolean>(false);
  const queuedSyncRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);
  const onNotifyRef = useRef(onNotify);

  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);

  useEffect(() => {
    clientIdRef.current = clientId;
  }, [clientId]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const updateStored = useCallback(
    (updater: StoredSyncState | ((prev: StoredSyncState) => StoredSyncState)) => {
      setStored((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        storedRef.current = next;
        persistState(next);
        return next;
      });
    },
    []
  );

  const acquireToken = useCallback(
    async (options: { interactive: boolean; forceRefresh?: boolean }): Promise<string> => {
      const current = storedRef.current;
      const cid = clientIdRef.current;
      if (!cid) {
        throw new Error('Google Client ID yapılandırılmamış.');
      }

      if (
        !options.forceRefresh &&
        current.accessToken &&
        Date.now() < current.expiresAt - 15_000
      ) {
        return current.accessToken;
      }

      // Try silent refresh first (skip on iOS standalone where popup refresh isn't reliable)
      if (!isIosStandalonePwa() && current.connected) {
        try {
          const refreshed = await requestGoogleAccessToken(cid, {
            silent: true,
            prompt: '',
            loginHint: current.user?.email,
          });
          const expiresAt = Date.now() + Math.max(refreshed.expiresIn - 60, 60) * 1000;
          updateStored((prev) => ({
            ...prev,
            accessToken: refreshed.accessToken,
            expiresAt,
          }));
          return refreshed.accessToken;
        } catch {
          if (!options.interactive) {
            throw new GoogleAuthExpiredError();
          }
        }
      }

      if (!options.interactive) {
        throw new GoogleAuthExpiredError();
      }

      const fresh = await requestGoogleAccessToken(cid, {
        prompt: current.user?.email ? '' : 'select_account',
        loginHint: current.user?.email,
      });
      const expiresAt = Date.now() + Math.max(fresh.expiresIn - 60, 60) * 1000;
      updateStored((prev) => ({
        ...prev,
        accessToken: fresh.accessToken,
        expiresAt,
      }));
      return fresh.accessToken;
    },
    [updateStored]
  );

  const runSync = useCallback(
    async (options: {
      interactive: boolean;
      notifySuccess?: boolean;
      overrideToken?: string;
    }): Promise<void> => {
      if (!storedRef.current.connected && !options.overrideToken) return;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline');
        if (options.interactive) {
          onNotifyRef.current('İnternet bağlantısı yok. Bağlantı geldiğinde otomatik senkronize edilecek.');
        }
        return;
      }

      if (syncInFlightRef.current) {
        queuedSyncRef.current = true;
        return;
      }

      syncInFlightRef.current = true;
      setStatus('syncing');
      setErrorMessage(null);

      const executeWithToken = async (token: string) => {
        // Ensure we have user profile info
        let user = storedRef.current.user;
        if (!user || !user.email) {
          user = await fetchGoogleUserProfile(token);
          updateStored((prev) => ({ ...prev, user }));
        }

        const localSnapshot = await exportSyncSnapshot();
        const remoteFile = await findDriveSyncFile(token);
        const remotePayload = remoteFile
          ? await downloadDriveSyncFile(token, remoteFile.id)
          : null;

        const { merged, localChanged, remoteChanged } = mergeSyncPayloads(
          localSnapshot,
          remotePayload
        );

        if (localChanged) {
          await applySyncedSnapshot(merged);
        }

        let fileId = remoteFile?.id ?? storedRef.current.driveFileId;
        if (remoteChanged || !remoteFile) {
          fileId = await uploadDriveSyncFile(token, merged, remoteFile?.id ?? null);
        }

        const now = Date.now();
        updateStored((prev) => ({
          ...prev,
          connected: true,
          user,
          driveFileId: fileId ?? prev.driveFileId,
          lastSyncedAt: now,
          hasPendingChanges: false,
        }));

        setStatus('synced');
        if (options.notifySuccess) {
          onNotifyRef.current(
            `Google Drive ile senkronize edildi (${merged.lists.length} liste, ${merged.words.length} kelime).`
          );
        }
      };

      try {
        const token =
          options.overrideToken ?? (await acquireToken({ interactive: options.interactive }));

        try {
          await executeWithToken(token);
        } catch (err) {
          if (err instanceof GoogleAuthExpiredError && !options.overrideToken) {
            // Clear stale token and retry once
            updateStored((prev) => ({ ...prev, accessToken: null, expiresAt: 0 }));
            const freshToken = await acquireToken({
              interactive: options.interactive,
              forceRefresh: true,
            });
            await executeWithToken(freshToken);
          } else {
            throw err;
          }
        }
      } catch (err) {
        if (err instanceof GoogleAuthCancelledError) {
          setStatus(storedRef.current.connected ? 'needs_reconnect' : 'idle');
        } else if (err instanceof GoogleAuthExpiredError) {
          updateStored((prev) => ({ ...prev, accessToken: null, expiresAt: 0 }));
          setStatus('needs_reconnect');
          if (options.interactive) {
            onNotifyRef.current('Google oturumu yenilenemedi. Lütfen tekrar bağlanın.');
          }
        } else {
          const msg = err instanceof Error ? err.message : 'Senkronizasyon sırasında hata oluştu.';
          setErrorMessage(msg);
          setStatus('error');
          if (options.interactive) {
            onNotifyRef.current(msg);
          }
        }
      } finally {
        syncInFlightRef.current = false;
        if (queuedSyncRef.current) {
          queuedSyncRef.current = false;
          if (storedRef.current.connected && navigator.onLine) {
            void runSync({ interactive: false });
          }
        }
      }
    },
    [acquireToken, updateStored]
  );

  // Handle OAuth redirect callback (iOS standalone PWA / popup fallback) + startup sync
  useEffect(() => {
    const callback = consumeOAuthRedirectCallback();
    if (callback) {
      if ('error' in callback) {
        setErrorMessage(callback.error);
        setStatus(storedRef.current.connected ? 'error' : 'idle');
        onNotifyRef.current(callback.error);
        return;
      }

      const expiresAt = Date.now() + Math.max(callback.expiresIn - 60, 60) * 1000;
      updateStored((prev) => ({
        ...prev,
        connected: true,
        accessToken: callback.accessToken,
        expiresAt,
      }));
      void runSync({
        interactive: false,
        notifySuccess: true,
        overrideToken: callback.accessToken,
      });
      return;
    }

    // If previously connected, perform an initial pull/sync on app startup
    if (storedRef.current.connected && clientIdRef.current) {
      if (navigator.onLine) {
        void runSync({ interactive: false });
      } else {
        setStatus('offline');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to local Dexie DB mutations for debounced auto-sync
  useEffect(() => {
    const unsubscribe = subscribeLocalChanges(() => {
      if (!storedRef.current.connected) return;

      updateStored((prev) => ({ ...prev, hasPendingChanges: true }));

      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        if (storedRef.current.connected && navigator.onLine) {
          void runSync({ interactive: false });
        }
      }, AUTO_SYNC_DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [runSync, updateStored]);

  // Auto-sync on coming back online or returning to app tab
  useEffect(() => {
    const handleOnline = () => {
      if (!storedRef.current.connected) return;
      void runSync({ interactive: false });
    };

    const handleOffline = () => {
      if (!storedRef.current.connected) return;
      setStatus('offline');
    };

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const cur = storedRef.current;
      if (!cur.connected || !navigator.onLine) return;
      const stale = !cur.lastSyncedAt || Date.now() - cur.lastSyncedAt > VISIBILITY_SYNC_INTERVAL_MS;
      if (cur.hasPendingChanges || stale) {
        void runSync({ interactive: false });
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [runSync]);

  const connect = useCallback(async () => {
    const cid = clientIdRef.current;
    if (!cid) {
      onNotifyRef.current('Önce Google Client ID ayarını yapmanız gerekiyor.');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      onNotifyRef.current('Google hesabına bağlanmak için internet bağlantısı gerekiyor.');
      return;
    }

    const prevStatus = statusRef.current;
    setErrorMessage(null);
    setStatus('syncing');

    try {
      const tokenRes = await requestGoogleAccessToken(cid, {
        prompt: 'select_account',
      });
      const expiresAt = Date.now() + Math.max(tokenRes.expiresIn - 60, 60) * 1000;
      const user = await fetchGoogleUserProfile(tokenRes.accessToken);

      updateStored((prev) => ({
        ...prev,
        connected: true,
        accessToken: tokenRes.accessToken,
        expiresAt,
        user,
        // Reset file id if switching to a different Google account
        driveFileId: prev.user?.email === user.email ? prev.driveFileId : null,
      }));

      await runSync({
        interactive: false,
        notifySuccess: true,
        overrideToken: tokenRes.accessToken,
      });
    } catch (err) {
      if (err instanceof GoogleAuthCancelledError) {
        setStatus(storedRef.current.connected ? (prevStatus === 'syncing' ? 'needs_reconnect' : prevStatus) : 'idle');
        return;
      }
      const msg = err instanceof Error ? err.message : 'Google ile bağlantı kurulamadı.';
      setErrorMessage(msg);
      setStatus(storedRef.current.connected ? 'error' : 'idle');
      onNotifyRef.current(msg);
    }
  }, [runSync, updateStored]);

  const syncNow = useCallback(async () => {
    if (!storedRef.current.connected) {
      await connect();
      return;
    }
    await runSync({ interactive: true, notifySuccess: true });
  }, [connect, runSync]);

  const disconnect = useCallback(async () => {
    const token = storedRef.current.accessToken;
    if (token) {
      void revokeGoogleToken(token);
    }
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    updateStored(EMPTY_STATE);
    setStatus('idle');
    setErrorMessage(null);
    onNotifyRef.current('Google Drive bağlantısı kesildi. Cihazdaki verileriniz korundu.');
  }, [updateStored]);

  const setManualClientId = useCallback((id: string) => {
    saveManualGoogleClientId(id);
    const trimmed = id.trim();
    clientIdRef.current = trimmed;
    setClientId(trimmed);
  }, []);

  return {
    status,
    isConnected: stored.connected,
    user: stored.user,
    lastSyncedAt: stored.lastSyncedAt,
    hasPendingChanges: stored.hasPendingChanges,
    errorMessage,
    clientId,
    hasBuiltInClientId: hasBuiltInGoogleClientId(),
    isNativeAndroid: isNativeCapacitor(),
    connect,
    syncNow,
    disconnect,
    setManualClientId,
  };
}
