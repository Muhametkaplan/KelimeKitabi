import { useState } from 'react';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  LogOut,
  ShieldCheck,
  Settings2,
  X,
  Smartphone,
} from 'lucide-react';
import type { CloudSyncController } from '../../sync/useCloudSync';

interface CloudSyncCardProps {
  cloudSync: CloudSyncController;
  onNotify: (msg: string) => void;
}

function formatLastSynced(ts: number | null): string {
  if (!ts) return 'Henüz senkronize edilmedi';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 45) return 'Az önce';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} dk önce`;
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const timeStr = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Bugün ${timeStr}`;
  const dateStr = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  return `${dateStr} ${timeStr}`;
}

function GoogleLogo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75z"
      />
    </svg>
  );
}

export function CloudSyncCard({ cloudSync, onNotify }: CloudSyncCardProps) {
  const [manageOpen, setManageOpen] = useState(false);
  const [clientIdDraft, setClientIdDraft] = useState(cloudSync.clientId);

  const isSyncing = cloudSync.status === 'syncing';
  const isConfigured = Boolean(cloudSync.clientId);

  const handleSaveClientId = () => {
    cloudSync.setManualClientId(clientIdDraft);
    onNotify(
      clientIdDraft.trim()
        ? 'Google Client ID kaydedildi. Artık Google ile bağlanabilirsiniz.'
        : 'Manuel Google Client ID temizlendi.'
    );
  };

  const renderStatusBadge = () => {
    if (cloudSync.status === 'syncing') {
      return (
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          Senkronize ediliyor...
        </span>
      );
    }
    if (cloudSync.status === 'offline') {
      return (
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            color: 'var(--text-secondary)',
          }}
        >
          <CloudOff className="w-3.5 h-3.5" />
          Çevrimdışı{cloudSync.hasPendingChanges ? ' · Bekleyen değişiklik' : ''}
        </span>
      );
    }
    if (cloudSync.status === 'needs_reconnect') {
      return (
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-fg)' }}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          Oturum yenileme gerekli
        </span>
      );
    }
    if (cloudSync.status === 'error') {
      return (
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-fg)' }}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          Senkronizasyon hatası
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
        style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-fg)' }}
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        Güncel · {formatLastSynced(cloudSync.lastSyncedAt)}
      </span>
    );
  };

  return (
    <>
      <div
        className="text-sm font-semibold px-1 mb-2.5"
        style={{ color: 'var(--text-secondary)' }}
      >
        Bulut Senkronizasyonu
      </div>

      <div
        className="rounded-3xl border p-4 mb-6 space-y-3.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {cloudSync.isNativeAndroid ? (
          <div className="flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
            >
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="font-semibold text-[15px]">Google Drive Senkronizasyonu</div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Android APK içinde Google giriş penceresi tarayıcı güvenlik kısıtı nedeniyle
                doğrudan açılamaz. Cihazlar arası otomatik eşitleme için uygulamayı tarayıcı/PWA
                üzerinden kullanabilir veya aşağıdaki <strong>Yedekle &amp; Geri Yükle</strong> ile
                aktarım yapabilirsiniz.
              </p>
            </div>
          </div>
        ) : cloudSync.isConnected ? (
          <>
            <div className="flex items-center gap-3.5">
              {cloudSync.user?.picture ? (
                <img
                  src={cloudSync.user.picture}
                  alt={cloudSync.user.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-2xl object-cover shrink-0 border"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-bold text-base"
                  style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
                >
                  {(cloudSync.user?.name || 'G').slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[15px] truncate">
                  {cloudSync.user?.name || 'Google Hesabı'}
                </div>
                {cloudSync.user?.email && (
                  <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                    {cloudSync.user.email}
                  </div>
                )}
                <div className="mt-1.5">{renderStatusBadge()}</div>
              </div>
            </div>

            {cloudSync.errorMessage && cloudSync.status === 'error' && (
              <div
                className="text-xs rounded-2xl px-3 py-2 border"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-fg)',
                }}
              >
                {cloudSync.errorMessage}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void cloudSync.syncNow()}
                className="h-11 rounded-2xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-fg)',
                }}
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {cloudSync.status === 'needs_reconnect' ? 'Tekrar Bağlan' : 'Şimdi Eşitle'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setClientIdDraft(cloudSync.clientId);
                  setManageOpen(true);
                }}
                className="h-11 rounded-2xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Settings2 className="w-4 h-4" />
                <span>Yönet</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start gap-3.5">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
              >
                <Cloud className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[15px]">Google Drive ile Eşitle</div>
                <p
                  className="text-xs leading-relaxed mt-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Tüm listeleriniz ve kelimeleriniz yalnızca <strong>kendi Google Drive</strong>{' '}
                  hesabınızda saklanır. Başka cihazdan aynı hesapla girerek verilerinize anında
                  ulaşın.
                </p>
              </div>
            </div>

            {isConfigured ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => void cloudSync.connect()}
                  className="flex-1 h-12 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2.5 border transition-opacity active:opacity-80 disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {isSyncing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <GoogleLogo className="w-5 h-5" />
                  )}
                  <span>{isSyncing ? 'Bağlanıyor...' : 'Google ile Bağlan'}</span>
                </button>
                {!cloudSync.hasBuiltInClientId && (
                  <button
                    type="button"
                    aria-label="Senkronizasyon ayarları"
                    onClick={() => {
                      setClientIdDraft(cloudSync.clientId);
                      setManageOpen(true);
                    }}
                    className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <Settings2 className="w-5 h-5 opacity-80" />
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setClientIdDraft(cloudSync.clientId);
                  setManageOpen(true);
                }}
                className="w-full h-11 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Settings2 className="w-4 h-4" />
                <span>Google Drive Kurulumunu Tamamla</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Manage / Setup Modal */}
      {manageOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center animate-fade-in"
          onClick={() => setManageOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 safe-bottom max-h-[84vh] overflow-y-auto space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Google Drive Senkronizasyonu</h2>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setManageOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="rounded-2xl p-3.5 border flex items-start gap-3"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <ShieldCheck
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: 'var(--accent-fg)' }}
              />
              <div className="text-xs leading-relaxed space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Verileriniz sadece sizin hesabınızda kalır
                </div>
                <p>
                  Uygulama yalnızca Google Drive içindeki gizli <code>appDataFolder</code> alanına
                  erişir. Diğer Drive dosyalarınızı göremez ve hiçbir dış sunucuya veri göndermez.
                </p>
              </div>
            </div>

            {cloudSync.isConnected && (
              <div
                className="rounded-2xl p-3.5 border space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>Bağlı Hesap</span>
                  <span className="font-semibold truncate max-w-[65%]">
                    {cloudSync.user?.email || cloudSync.user?.name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>Son Senkronizasyon</span>
                  <span className="font-semibold">
                    {formatLastSynced(cloudSync.lastSyncedAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>Bekleyen Değişiklik</span>
                  <span className="font-semibold">
                    {cloudSync.hasPendingChanges ? 'Var' : 'Yok'}
                  </span>
                </div>
              </div>
            )}

            {!cloudSync.hasBuiltInClientId && (
              <div
                className="rounded-2xl p-3.5 border space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="text-xs font-semibold">Google OAuth Client ID</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Uygulama henüz bir <code>VITE_GOOGLE_CLIENT_ID</code> ile derlenmemiş. Test için
                  Google Cloud Console&apos;dan aldığınız Web Client ID&apos;yi aşağıya
                  yapıştırabilirsiniz.
                </p>
                <input
                  type="text"
                  value={clientIdDraft}
                  onChange={(e) => setClientIdDraft(e.target.value)}
                  placeholder="123456789-xxxx.apps.googleusercontent.com"
                  className="w-full h-11 px-3.5 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleSaveClientId}
                  className="w-full h-10 rounded-xl font-semibold text-xs"
                  style={{
                    backgroundColor: 'var(--btn-primary-bg)',
                    color: 'var(--btn-primary-fg)',
                  }}
                >
                  Client ID&apos;yi Kaydet
                </button>
              </div>
            )}

            {cloudSync.isConnected && (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => void cloudSync.syncNow()}
                  className="w-full h-11 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: 'var(--btn-primary-bg)',
                    color: 'var(--btn-primary-fg)',
                  }}
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>Şimdi Senkronize Et</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void cloudSync.disconnect();
                    setManageOpen(false);
                  }}
                  className="w-full h-11 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 border"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    borderColor: 'var(--danger-border)',
                    color: 'var(--danger-fg)',
                  }}
                >
                  <LogOut className="w-4 h-4" />
                  <span>Bağlantıyı Kes</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
