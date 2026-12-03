import { Capacitor } from '@capacitor/core';
import type { CloudSyncPayload, GoogleUserProfile } from '../types';
import { isValidCloudPayload } from './merge';

const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'openid',
  'email',
  'profile',
].join(' ');

const SYNC_FILE_NAME = 'kelime-kitabi-sync.json';
const MANUAL_CLIENT_ID_KEY = 'kelime_kitabi_google_client_id';
const OAUTH_STATE_KEY = 'kelime_kitabi_oauth_state';
const GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export class GoogleAuthExpiredError extends Error {
  constructor(message = 'Google oturum süresi doldu.') {
    super(message);
    this.name = 'GoogleAuthExpiredError';
  }
}

export class GoogleAuthCancelledError extends Error {
  constructor(message = 'Google girişi iptal edildi.') {
    super(message);
    this.name = 'GoogleAuthCancelledError';
  }
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

interface GoogleGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        hint?: string;
        callback: (resp: GisTokenResponse) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => GisTokenClient;
      revoke?: (token: string, done?: () => void) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleGlobal;
  }
}

export function isNativeCapacitor(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isIosStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  const isIos = /iPad|iPhone|iPod/.test(nav.userAgent);
  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  return isIos && isStandalone;
}

export function hasBuiltInGoogleClientId(): boolean {
  return Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim());
}

export function getGoogleClientId(): string {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  if (envId) return envId;
  try {
    return localStorage.getItem(MANUAL_CLIENT_ID_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveManualGoogleClientId(clientId: string): void {
  const trimmed = clientId.trim();
  try {
    if (trimmed) {
      localStorage.setItem(MANUAL_CLIENT_ID_KEY, trimmed);
    } else {
      localStorage.removeItem(MANUAL_CLIENT_ID_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

let gsiScriptPromise: Promise<void> | null = null;

export function loadGoogleGsiScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Tarayıcı ortamı bulunamadı.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GSI_SCRIPT_URL}"]`
    );

    const timeout = window.setTimeout(() => {
      gsiScriptPromise = null;
      reject(new Error('Google giriş servisi yüklenemedi. İnternet bağlantınızı kontrol edin.'));
    }, 10000);

    const onLoad = () => {
      window.clearTimeout(timeout);
      if (window.google?.accounts?.oauth2) {
        resolve();
      } else {
        gsiScriptPromise = null;
        reject(new Error('Google giriş servisi başlatılamadı.'));
      }
    };

    const onError = () => {
      window.clearTimeout(timeout);
      gsiScriptPromise = null;
      reject(new Error('Google giriş servisi yüklenemedi.'));
    };

    if (existing) {
      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GSI_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = onLoad;
    script.onerror = onError;
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export function getOAuthRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function startOAuthRedirect(clientId: string, loginHint?: string): void {
  const state =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  try {
    sessionStorage.setItem(OAUTH_STATE_KEY, state);
  } catch {
    // ignore
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getOAuthRedirectUri(),
    response_type: 'token',
    scope: DRIVE_SCOPES,
    include_granted_scopes: 'true',
    state,
    prompt: loginHint ? 'consent' : 'select_account',
  });
  if (loginHint) {
    params.set('login_hint', loginHint);
  }

  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export function consumeOAuthRedirectCallback():
  | { accessToken: string; expiresIn: number }
  | { error: string }
  | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash || (!hash.includes('access_token=') && !hash.includes('error='))) {
    return null;
  }

  const params = new URLSearchParams(hash.slice(1));
  const accessToken = params.get('access_token');
  const error = params.get('error');
  const returnedState = params.get('state');
  const expiresIn = Number(params.get('expires_in') ?? '3600');

  // Always clean the URL hash so the token does not remain in history
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);

  let expectedState: string | null = null;
  try {
    expectedState = sessionStorage.getItem(OAUTH_STATE_KEY);
    sessionStorage.removeItem(OAUTH_STATE_KEY);
  } catch {
    // ignore
  }

  if (expectedState && returnedState && expectedState !== returnedState) {
    return { error: 'Güvenlik doğrulaması eşleşmedi. Lütfen tekrar deneyin.' };
  }

  if (error) {
    return {
      error:
        error === 'access_denied'
          ? 'Google erişim izni iptal edildi.'
          : `Google giriş hatası: ${error}`,
    };
  }

  if (accessToken) {
    return { accessToken, expiresIn: Number.isFinite(expiresIn) ? expiresIn : 3600 };
  }

  return null;
}

export async function requestGoogleAccessToken(
  clientId: string,
  options: { prompt?: 'select_account' | 'consent' | ''; loginHint?: string; silent?: boolean } = {}
): Promise<{ accessToken: string; expiresIn: number }> {
  if (!options.silent && isIosStandalonePwa()) {
    startOAuthRedirect(clientId, options.loginHint);
    // Page is navigating away; return a never-resolving promise to avoid transient error flash
    return new Promise(() => {});
  }

  await loadGoogleGsiScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google giriş servisi kullanılamıyor.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const timeoutMs = options.silent ? 6500 : 120000;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(
        options.silent
          ? new GoogleAuthExpiredError('Sessiz oturum yenileme zaman aşımına uğradı.')
          : new GoogleAuthCancelledError('Giriş penceresi zaman aşımına uğradı.')
      );
    }, timeoutMs);

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      fn();
    };

    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPES,
      hint: options.loginHint,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          const msg = resp.error_description || resp.error || 'Erişim izni alınamadı.';
          finish(() =>
            reject(
              options.silent
                ? new GoogleAuthExpiredError(msg)
                : new Error(msg)
            )
          );
          return;
        }
        const expiresIn = Number(resp.expires_in ?? 3600);
        finish(() =>
          resolve({
            accessToken: resp.access_token!,
            expiresIn: Number.isFinite(expiresIn) ? expiresIn : 3600,
          })
        );
      },
      error_callback: (err) => {
        if (err.type === 'popup_closed') {
          finish(() => reject(new GoogleAuthCancelledError()));
          return;
        }
        if (err.type === 'popup_failed_to_open' && !options.silent) {
          // Popup blocked on mobile/PWA: fall back seamlessly to redirect flow
          finish(() => {
            startOAuthRedirect(clientId, options.loginHint);
          });
          return;
        }
        finish(() =>
          reject(
            options.silent
              ? new GoogleAuthExpiredError(err.message || 'Oturum yenilenemedi.')
              : new Error(err.message || 'Google giriş penceresi açılamadı.')
          )
        );
      },
    });

    client.requestAccessToken({
      prompt: options.prompt ?? (options.silent ? '' : 'select_account'),
      hint: options.loginHint,
    });
  });
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    throw new GoogleAuthExpiredError();
  }
  if (!res.ok) {
    throw new Error('Google hesap bilgileri alınamadı.');
  }
  const data = (await res.json()) as {
    email?: string;
    name?: string;
    picture?: string;
  };
  return {
    email: data.email ?? '',
    name: data.name ?? data.email ?? 'Google Hesabı',
    picture: data.picture,
  };
}

export async function revokeGoogleToken(accessToken: string): Promise<void> {
  try {
    await fetch(
      `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(accessToken)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );
  } catch {
    // best effort
  }
}

interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
}

export async function findDriveSyncFile(accessToken: string): Promise<DriveFileMeta | null> {
  const q = encodeURIComponent(`name='${SYNC_FILE_NAME}' and trashed=false`);
  const url =
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder` +
    `&q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=5`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    throw new GoogleAuthExpiredError();
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Drive erişim hatası (${res.status})${text ? `: ${text.slice(0, 120)}` : ''}`);
  }

  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files?.[0] ?? null;
}

export async function downloadDriveSyncFile(
  accessToken: string,
  fileId: string
): Promise<CloudSyncPayload | null> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    throw new GoogleAuthExpiredError();
  }
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Google Drive dosyası okunamadı (${res.status}).`);
  }

  const raw: unknown = await res.json();
  if (!isValidCloudPayload(raw)) {
    throw new Error('Google Drive üzerindeki yedek dosyası geçersiz formatta.');
  }
  return raw;
}

export async function uploadDriveSyncFile(
  accessToken: string,
  payload: CloudSyncPayload,
  existingFileId?: string | null
): Promise<string> {
  const bodyJson = JSON.stringify(payload);

  if (existingFileId) {
    const url = `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      existingFileId
    )}?uploadType=media&fields=id`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: bodyJson,
    });

    if (res.status === 401) {
      throw new GoogleAuthExpiredError();
    }
    if (!res.ok) {
      throw new Error(`Google Drive güncellenemedi (${res.status}).`);
    }
    const data = (await res.json()) as { id: string };
    return data.id;
  }

  const boundary = 'kelime_kitabi_sync_boundary_' + Date.now();
  const metadata = JSON.stringify({
    name: SYNC_FILE_NAME,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  });

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${bodyJson}\r\n` +
    `--${boundary}--`;

  const url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (res.status === 401) {
    throw new GoogleAuthExpiredError();
  }
  if (!res.ok) {
    throw new Error(`Google Drive dosyası oluşturulamadı (${res.status}).`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}
