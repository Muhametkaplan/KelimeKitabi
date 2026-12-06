import { useRef, useState } from 'react';
import {
  MoonStar,
  Layers,
  Volume2,
  Bell,
  FolderDown,
  Info,
  Sparkles,
  Sun,
  Moon,
  Monitor,
  Check,
  X,
  Download,
  Upload,
} from 'lucide-react';
import type { AppSettings, BackupData, SortOrder, ThemeMode } from '../../types';
import { exportBackup, getLocalDateString, importBackup } from '../../db/database';
import { speakText } from '../../utils/tts';
import type { CloudSyncController } from '../../sync/useCloudSync';
import { CloudSyncCard } from './CloudSyncCard';

interface ProfileTabProps {
  settings: AppSettings;
  cloudSync: CloudSyncController;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onNotify: (msg: string) => void;
  externalOpenModal?: 'list_options' | null;
  onClearExternalModal?: () => void;
}

type ActiveModal =
  | 'theme'
  | 'list_options'
  | 'tts'
  | 'reminder'
  | 'backup'
  | 'about'
  | 'changelog'
  | null;

const SORT_OPTIONS: { id: SortOrder; label: string }[] = [
  { id: 'newest', label: 'En yeni eklenenler' },
  { id: 'oldest', label: 'En eski eklenenler' },
  { id: 'alpha_asc', label: 'Alfabetik (A → Z)' },
  { id: 'alpha_desc', label: 'Alfabetik (Z → A)' },
];

export function ProfileTab({
  settings,
  cloudSync,
  onUpdateSettings,
  onNotify,
  externalOpenModal,
  onClearExternalModal,
}: ProfileTabProps) {
  const [internalModal, setInternalModal] = useState<ActiveModal>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeModal = externalOpenModal ?? internalModal;
  const closeModal = () => {
    setInternalModal(null);
    onClearExternalModal?.();
  };

  const handleExport = async () => {
    try {
      const data = await exportBackup();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kelime-kitabi-yedek-${getLocalDateString()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify(`Yedek oluşturuldu (${data.lists.length} liste, ${data.words.length} kelime).`);
    } catch {
      onNotify('Yedek dosyası oluşturulamadı.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupData;
      const summary = await importBackup(parsed, importMode);
      onNotify(
        `Geri yükleme tamamlandı: ${summary.listsCount} liste, ${summary.wordsCount} kelime.`
      );
      closeModal();
    } catch {
      onNotify('Yedek dosyası okunamadı. Geçerli bir Kelime Kitabı JSON dosyası seçin.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReminderToggle = async () => {
    const next = !settings.reminderEnabled;
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore
      }
    }
    await onUpdateSettings({ reminderEnabled: next });
    onNotify(
      next
        ? `Günlük hatırlatıcı ${settings.reminderTime} için ayarlandı.`
        : 'Hatırlatıcı kapatıldı.'
    );
  };

  const rowClass =
    'w-full px-4 py-4 flex items-center gap-4 text-left transition-opacity active:opacity-70';

  return (
    <div className="flex flex-col min-h-full pb-28 px-4 pt-3">
      <h1 className="text-2xl font-bold px-1 mb-5">Profil</h1>

      {/* Section: Bulut Senkronizasyonu */}
      <CloudSyncCard cloudSync={cloudSync} onNotify={onNotify} />

      {/* Section: Ayarlar */}
      <div
        className="text-sm font-semibold px-1 mb-2.5"
        style={{ color: 'var(--text-secondary)' }}
      >
        Ayarlar
      </div>

      <div
        className="rounded-3xl border overflow-hidden divide-y mb-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <button type="button" onClick={() => setInternalModal('theme')} className={rowClass}>
          <MoonStar className="w-6 h-6 shrink-0 opacity-85" />
          <div className="min-w-0">
            <div className="font-semibold text-[15px]">Görünüm &amp; Tema</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Uygulamanın görünümünü özelleştirin
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setInternalModal('list_options')}
          className={rowClass}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Layers className="w-6 h-6 shrink-0 opacity-85" />
          <div className="min-w-0">
            <div className="font-semibold text-[15px]">Liste Seçenekleri</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Listelerinizle ilgili genel ayarları düzenleyin
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setInternalModal('tts')}
          className={rowClass}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Volume2 className="w-6 h-6 shrink-0 opacity-85" />
          <div className="min-w-0">
            <div className="font-semibold text-[15px]">Sesletim Seçenekleri</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Liste ve alıştırmalardaki sesletim seçeneklerini düzenleyin
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setInternalModal('reminder')}
          className={rowClass}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Bell className="w-6 h-6 shrink-0 opacity-85" />
          <div className="min-w-0">
            <div className="font-semibold text-[15px]">Hatırlatıcı</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Alıştırma yapmak için hatırlatıcı kurun
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setInternalModal('backup')}
          className={rowClass}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <FolderDown className="w-6 h-6 shrink-0 opacity-85" />
          <div className="min-w-0">
            <div className="font-semibold text-[15px]">Yedekle &amp; Geri Yükle</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Yerel yedek dosyası oluşturun veya geri yükleyin
            </div>
          </div>
        </button>
      </div>

      {/* Section: Kelime Kitabı */}
      <div
        className="text-sm font-semibold px-1 mb-2.5"
        style={{ color: 'var(--text-secondary)' }}
      >
        Kelime Kitabı
      </div>

      <div
        className="rounded-3xl border overflow-hidden divide-y mb-8"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <button type="button" onClick={() => setInternalModal('about')} className={rowClass}>
          <Info className="w-6 h-6 shrink-0 opacity-85" />
          <span className="font-semibold text-[15px]">Uygulama Hakkında</span>
        </button>

        <button
          type="button"
          onClick={() => setInternalModal('changelog')}
          className={rowClass}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Sparkles className="w-6 h-6 shrink-0 opacity-85" />
          <span className="font-semibold text-[15px]">Güncelleme Notları</span>
        </button>
      </div>

      {/* Footer */}
      <div className="text-center text-xs space-y-1 pb-4" style={{ color: 'var(--text-muted)' }}>
        <div>1.2.0</div>
        <div>İrem aşkı ile geliştirildi.</div>
      </div>

      {/* MODALS */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center animate-fade-in"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 safe-bottom max-h-[82vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Theme Modal */}
            {activeModal === 'theme' && (
              <div>
                <ModalHeader title="Görünüm & Tema" onClose={closeModal} />
                <div className="space-y-2.5">
                  {(
                    [
                      { id: 'light', label: 'Açık Tema', desc: 'Aydınlık ve ferah görünüm', icon: Sun },
                      { id: 'dark', label: 'Koyu Tema', desc: 'Göz yormayan karanlık görünüm', icon: Moon },
                      { id: 'system', label: 'Sistem Varsayılanı', desc: 'Cihaz temasına otomatik uyar', icon: Monitor },
                    ] as { id: ThemeMode; label: string; desc: string; icon: typeof Sun }[]
                  ).map(({ id, label, desc, icon: Icon }) => {
                    const active = settings.theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => void onUpdateSettings({ theme: id })}
                        className="w-full p-3.5 rounded-2xl border flex items-center gap-3.5 text-left transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent-bg)' : 'transparent',
                          borderColor: active ? 'var(--accent-fg)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                        }}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <div className="flex-1">
                          <div className="font-semibold text-sm">{label}</div>
                          <div className="text-xs opacity-75">{desc}</div>
                        </div>
                        {active && <Check className="w-5 h-5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* List Options Modal */}
            {activeModal === 'list_options' && (
              <div className="space-y-5">
                <ModalHeader title="Liste Seçenekleri" onClose={closeModal} />
                <div>
                  <div className="text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                    Kelime Sıralaması
                  </div>
                  <div className="space-y-2">
                    {SORT_OPTIONS.map((opt) => {
                      const active = settings.sortOrder === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void onUpdateSettings({ sortOrder: opt.id })}
                          className="w-full px-3.5 py-3 rounded-xl border flex items-center justify-between text-sm font-medium"
                          style={{
                            backgroundColor: active ? 'var(--accent-bg)' : 'transparent',
                            borderColor: active ? 'var(--accent-fg)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                          }}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="w-4 h-4" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div>
                    <div className="font-medium text-sm">Karşılıkları Gizle</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Listedeki kelimelerin anlamlarını göz simgesine basana kadar sakla
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.hideMeaningsInList}
                    onChange={() =>
                      void onUpdateSettings({ hideMeaningsInList: !settings.hideMeaningsInList })
                    }
                  />
                </div>
              </div>
            )}

            {/* TTS Options Modal */}
            {activeModal === 'tts' && (
              <div className="space-y-5">
                <ModalHeader title="Sesletim Seçenekleri" onClose={closeModal} />
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Konuşma Hızı</span>
                    <span className="text-sm font-bold" style={{ color: 'var(--accent-fg)' }}>
                      {settings.ttsRate.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.6}
                    step={0.1}
                    value={settings.ttsRate}
                    onChange={(e) =>
                      void onUpdateSettings({ ttsRate: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[var(--btn-primary-bg)]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">Alıştırmalarda Otomatik Oku</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Yeni kelime geldiğinde cihaz sesli okusun
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.ttsAutoSpeak}
                    onChange={() =>
                      void onUpdateSettings({ ttsAutoSpeak: !settings.ttsAutoSpeak })
                    }
                  />
                </div>

                <button
                  type="button"
                  onClick={() => speakText('Hello! Welcome to Kelime Kitabı.', 'en-US', settings.ttsRate)}
                  className="w-full h-11 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: 'var(--accent-bg)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Sesi Test Et</span>
                </button>
              </div>
            )}

            {/* Reminder Modal */}
            {activeModal === 'reminder' && (
              <div className="space-y-5">
                <ModalHeader title="Hatırlatıcı" onClose={closeModal} />
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">Günlük Çalışma Hatırlatıcısı</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Her gün belirlediğin saatte pratik yapmayı hatırla
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.reminderEnabled}
                    onChange={() => void handleReminderToggle()}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Hatırlatma Saati</label>
                  <input
                    type="time"
                    value={settings.reminderTime}
                    onChange={(e) => void onUpdateSettings({ reminderTime: e.target.value })}
                    className="w-full h-12 px-4 rounded-2xl border text-base outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Backup & Restore Modal */}
            {activeModal === 'backup' && (
              <div className="space-y-4">
                <ModalHeader title="Yedekle & Geri Yükle" onClose={closeModal} />
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Tüm listeleriniz, kelimeleriniz ve çalışma istatistikleriniz cihazınızda yerel
                  olarak saklanır. Başka bir cihaza aktarmak için JSON yedeği alabilirsiniz.
                </p>

                <button
                  type="button"
                  onClick={() => void handleExport()}
                  className="w-full h-12 rounded-2xl font-semibold flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: 'var(--btn-primary-bg)',
                    color: 'var(--btn-primary-fg)',
                  }}
                >
                  <Download className="w-5 h-5" />
                  <span>Yedek Dosyası Oluştur (.json)</span>
                </button>

                <div
                  className="rounded-2xl p-3.5 border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Geri Yükleme Modu
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('replace')}
                      className="py-2 rounded-xl text-xs font-semibold border"
                      style={{
                        backgroundColor:
                          importMode === 'replace' ? 'var(--accent-bg)' : 'transparent',
                        borderColor:
                          importMode === 'replace' ? 'var(--accent-fg)' : 'var(--border-subtle)',
                        color:
                          importMode === 'replace' ? 'var(--accent-fg)' : 'var(--text-primary)',
                      }}
                    >
                      Mevcutların Üzerine Yaz
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMode('merge')}
                      className="py-2 rounded-xl text-xs font-semibold border"
                      style={{
                        backgroundColor:
                          importMode === 'merge' ? 'var(--accent-bg)' : 'transparent',
                        borderColor:
                          importMode === 'merge' ? 'var(--accent-fg)' : 'var(--border-subtle)',
                        color:
                          importMode === 'merge' ? 'var(--accent-fg)' : 'var(--text-primary)',
                      }}
                    >
                      Mevcutlarla Birleştir
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-11 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <Upload className="w-4 h-4" />
                    <span>Yedekten Geri Yükle</span>
                  </button>
                </div>
              </div>
            )}

            {/* About Modal */}
            {activeModal === 'about' && (
              <div className="space-y-3">
                <ModalHeader title="Kelime Kitabı" onClose={closeModal} />
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  <strong>Kelime Kitabı</strong>, kendi kelime listelerinizi oluşturup 6 farklı
                  interaktif çalışma moduyla tamamen internetsiz (offline) pratik yapabilmeniz için
                  tasarlanmıştır.
                </p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  iPhone ve iPad&apos;de Safari üzerinden <em>Ana Ekrana Ekle</em> ile tam ekran
                  uygulama gibi kullanabilir, Android cihazlarda doğrudan kurabilirsiniz.
                </p>
              </div>
            )}

            {/* Changelog Modal */}
            {activeModal === 'changelog' && (
              <div className="space-y-3">
                <ModalHeader title="Güncelleme Notları" onClose={closeModal} />
                <div
                  className="rounded-2xl p-4 border space-y-2 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-bold">v1.2.0 — Aralıklı Tekrar (SRS / Anki)</div>
                  <ul className="list-disc pl-5 space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <li>SM-2 algoritması ile unutma eğrisine göre otomatik tekrar planlama</li>
                    <li>Kelime Kartları modunda 4 seviyeli değerlendirme (Tekrar / Zor / İyi / Kolay) ve oturum içi tekrar kuyruğu</li>
                    <li>Çalışma sekmesinde &quot;Bugünkü Akıllı Tekrar&quot; kartı ve tüm modlarda &quot;Tekrar Zamanı&quot; filtresi</li>
                    <li>Kelimelerim, Kelime Detayı ve İstatistik ekranlarında yaklaşan tekrar takibi (Google Drive senkronizasyonuna dahil)</li>
                  </ul>
                </div>
                <div
                  className="rounded-2xl p-4 border space-y-2 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-bold">v1.1.0 — Google Drive Senkronizasyonu</div>
                  <ul className="list-disc pl-5 space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <li>Kişisel Google Drive (appDataFolder) ile cihazlar arası otomatik eşitleme</li>
                    <li>Hiçbir harici sunucuya veri göndermeden tam gizlilikle bulut yedekleme</li>
                    <li>Çevrimdışı (offline) çalışma + bağlantı geldiğinde akıllı iki yönlü birleştirme</li>
                  </ul>
                </div>
                <div
                  className="rounded-2xl p-4 border space-y-2 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-bold">v1.0.0 — İlk Sürüm</div>
                  <ul className="list-disc pl-5 space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <li>Özelleştirilebilir renk, simge ve dil destekli listeler</li>
                    <li>Zengin kelime kartları (örnek, not, tür, eş/zıt anlam, renk etiketi)</li>
                    <li>6 çalışma modu: Kelime Kartları, Çoktan Seçmeli, Yazma, Eşleştirme, Karışık Kelimeler, Hızlı Kartlar</li>
                    <li>Otomatik öğrenme durumu takibi, seri ve aylık çalışma takvimi</li>
                    <li>Açık, Koyu ve Sistem temaları + yerel JSON yedekleme</li>
                    <li>PWA (iOS/Web) ve Capacitor (Android APK) desteği</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-lg font-bold">{title}</h2>
      <button
        type="button"
        aria-label="Kapat"
        onClick={onClose}
        className="w-9 h-9 rounded-full flex items-center justify-center"
        style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0"
      style={{
        backgroundColor: checked ? 'var(--btn-primary-bg)' : 'var(--border-strong)',
      }}
    >
      <span
        className="w-5 h-5 rounded-full bg-white shadow-sm transition-transform"
        style={{
          transform: checked ? 'translateX(20px)' : 'translateX(0)',
        }}
      />
    </button>
  );
}
