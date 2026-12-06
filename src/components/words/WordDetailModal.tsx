import { Volume2, Pencil, Trash2, X, Clock } from 'lucide-react';
import { STATUS_LABELS, type Word, type WordList, type WordStatus } from '../../types';
import { speakText } from '../../utils/tts';
import { formatIntervalDays, formatNextReviewLabel, getWordSrsState } from '../../utils/srs';

interface WordDetailModalProps {
  word: Word;
  list: WordList;
  ttsRate: number;
  readOnly?: boolean;
  onChangeStatus?: (wordId: string, status: WordStatus) => void;
  onEdit?: (word: Word) => void;
  onDelete?: (wordId: string) => void;
  onClose: () => void;
}

const STATUSES: WordStatus[] = ['new', 'hard', 'learning', 'learned'];

export function WordDetailModal({
  word,
  list,
  ttsRate,
  readOnly = false,
  onChangeStatus,
  onEdit,
  onDelete,
  onClose,
}: WordDetailModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[85vh] overflow-y-auto safe-bottom"
        style={{ backgroundColor: 'var(--bg-surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="w-2 self-stretch rounded-full shrink-0"
              style={{ backgroundColor: word.color }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold break-words">{word.term}</h2>
                <button
                  type="button"
                  aria-label="Kelimeyi seslendir"
                  onClick={() => speakText(word.term, list.wordLang || 'en-US', ttsRate)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 active:scale-95"
                  style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <p className="text-lg italic" style={{ color: 'var(--text-secondary)' }}>
                  {word.meaning}
                </p>
                {list.meaningLang && (
                  <button
                    type="button"
                    aria-label="Karşılığı seslendir"
                    onClick={() => speakText(word.meaning, list.meaningLang, ttsRate)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 opacity-75 active:scale-95"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Chips */}
        {!readOnly && onChangeStatus && (
          <div className="mb-4">
            <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
              Öğrenme Durumu
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {STATUSES.map((st) => {
                const active = word.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onChangeStatus(word.id, st)}
                    className="py-2 px-1 rounded-xl text-xs font-semibold border transition-colors"
                    style={{
                      backgroundColor: active ? list.color : 'transparent',
                      borderColor: active ? list.color : 'var(--border-subtle)',
                      color: active ? '#FFFFFF' : 'var(--text-secondary)',
                    }}
                  >
                    {STATUS_LABELS[st]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Metadata fields */}
        <div className="space-y-3">
          {word.wordType && (
            <InfoBlock label="Kelime Türü" value={word.wordType} />
          )}
          {word.example && (
            <InfoBlock
              label="Örnek"
              value={word.example}
              onSpeak={() => speakText(word.example, list.wordLang || 'en-US', ttsRate)}
            />
          )}
          {word.notes && <InfoBlock label="Tanım / Notlar" value={word.notes} />}
          {word.synonym && <InfoBlock label="Eş Anlamlı" value={word.synonym} />}
          {word.antonym && <InfoBlock label="Zıt Anlamlı" value={word.antonym} />}

          {!word.wordType &&
            !word.example &&
            !word.notes &&
            !word.synonym &&
            !word.antonym && (
              <p className="text-sm py-2" style={{ color: 'var(--text-muted)' }}>
                Bu kelime için ek not veya örnek girilmemiş.
              </p>
            )}
        </div>

        {/* Progress Mini Stats */}
        <div
          className="mt-4 rounded-2xl p-3 flex items-center justify-around text-center"
          style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
        >
          <div>
            <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {word.correctCount}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Doğru
            </div>
          </div>
          <div className="w-px h-7" style={{ backgroundColor: 'var(--border-subtle)' }} />
          <div>
            <div className="text-base font-bold text-rose-600 dark:text-rose-400">
              {word.wrongCount}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Yanlış
            </div>
          </div>
          <div className="w-px h-7" style={{ backgroundColor: 'var(--border-subtle)' }} />
          <div>
            <div className="text-base font-bold">{word.correctStreak}</div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Seri
            </div>
          </div>
        </div>

        {/* Spaced Repetition (SRS) Schedule Info */}
        {(() => {
          const srs = getWordSrsState(word);
          const nextReview = formatNextReviewLabel(word);
          return (
            <div
              className="mt-2.5 rounded-2xl px-3.5 py-2.5 border flex items-center justify-between text-xs"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Clock
                  className="w-4 h-4 shrink-0"
                  style={{ color: nextReview.isDue ? 'var(--accent-fg)' : 'var(--text-muted)' }}
                />
                <span style={{ color: 'var(--text-secondary)' }}>Sonraki Tekrar:</span>
                <span
                  className="font-semibold truncate"
                  style={{ color: nextReview.isDue ? 'var(--accent-fg)' : 'var(--text-primary)' }}
                >
                  {nextReview.text}
                </span>
              </div>
              <span
                className="font-medium shrink-0 ml-2"
                style={{ color: 'var(--text-muted)' }}
              >
                {srs.interval > 0 ? formatIntervalDays(srs.interval) : 'Başlangıç'} ·{' '}
                {srs.easeFactor.toFixed(1)}x
              </span>
            </div>
          );
        })()}

        {/* Actions */}
        {!readOnly && (
          <div className="mt-4 flex gap-2.5">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(word);
                }}
                className="flex-1 h-11 rounded-2xl font-semibold flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--accent-bg)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Pencil className="w-4 h-4" />
                <span>Düzenle</span>
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(word.id);
                  onClose();
                }}
                className="h-11 px-4 rounded-2xl font-semibold flex items-center justify-center gap-1.5 border"
                style={{
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-border)',
                }}
              >
                <Trash2 className="w-4 h-4" />
                <span>Sil</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function InfoBlock({
  label,
  value,
  onSpeak,
}: {
  label: string;
  value: string;
  onSpeak?: () => void;
}) {
  return (
    <div
      className="rounded-2xl p-3.5 border"
      style={{
        backgroundColor: 'var(--bg-app)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          {label}
        </span>
        {onSpeak && (
          <button
            type="button"
            aria-label="Seslendir"
            onClick={onSpeak}
            className="p-1 rounded-lg opacity-75 active:scale-95"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      <div className="text-sm whitespace-pre-wrap">{value}</div>
    </div>
  );
}
