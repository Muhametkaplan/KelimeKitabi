import { X } from 'lucide-react';
import {
  STATUS_LABELS,
  type AppSettings,
  type StudyDirection,
  type WordStatus,
} from '../../types';

interface StudySettingsModalProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

const DIRECTIONS: { id: StudyDirection; label: string }[] = [
  { id: 'word_to_meaning', label: 'Kelime → Karşılık' },
  { id: 'meaning_to_word', label: 'Karşılık → Kelime' },
  { id: 'mixed', label: 'Karışık' },
];

const FILTERS: (WordStatus | 'all')[] = ['all', 'new', 'hard', 'learning', 'learned'];
const COUNTS = [0, 5, 10, 20, 30];

export function StudySettingsModal({
  settings,
  onUpdate,
  onClose,
}: StudySettingsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 space-y-5 safe-bottom"
        style={{ backgroundColor: 'var(--bg-surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Çalışma Ayarları</h2>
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

        {/* Direction */}
        <div>
          <div className="text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
            Soru Yönü
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DIRECTIONS.map((d) => {
              const active = settings.studyDirection === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onUpdate({ studyDirection: d.id })}
                  className="py-2.5 px-2 rounded-xl text-xs font-semibold border transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-bg)' : 'transparent',
                    borderColor: active ? 'var(--accent-fg)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                  }}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Status Filter */}
        <div>
          <div className="text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
            Hangi Kelimeler Sorulsun?
          </div>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const active = settings.studyFilter === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => onUpdate({ studyFilter: f })}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-bg)' : 'transparent',
                    borderColor: active ? 'var(--accent-fg)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                  }}
                >
                  {STATUS_LABELS[f]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Session Limit */}
        <div>
          <div className="text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
            Oturum Kelime Sayısı
          </div>
          <div className="grid grid-cols-5 gap-2">
            {COUNTS.map((c) => {
              const active = settings.studyCount === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => onUpdate({ studyCount: c })}
                  className="py-2 rounded-xl text-xs font-semibold border transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-bg)' : 'transparent',
                    borderColor: active ? 'var(--accent-fg)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                  }}
                >
                  {c === 0 ? 'Tümü' : c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Auto-speak */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <div className="font-medium text-sm">Otomatik Seslendirme</div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Her yeni soruda kelimeyi otomatik oku
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.ttsAutoSpeak}
            onClick={() => onUpdate({ ttsAutoSpeak: !settings.ttsAutoSpeak })}
            className="w-12 h-7 rounded-full p-1 transition-colors flex items-center"
            style={{
              backgroundColor: settings.ttsAutoSpeak
                ? 'var(--btn-primary-bg)'
                : 'var(--border-strong)',
            }}
          >
            <span
              className="w-5 h-5 rounded-full bg-white shadow-sm transition-transform"
              style={{
                transform: settings.ttsAutoSpeak ? 'translateX(20px)' : 'translateX(0)',
              }}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
