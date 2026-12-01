import { CheckCircle2, XCircle, Clock, RotateCcw, RefreshCw, Home } from 'lucide-react';
import type { StudySessionResult, Word } from '../../types';

interface StudyResultScreenProps {
  result: StudySessionResult;
  wordsById: Record<string, Word>;
  onRetryWrong: () => void;
  onRestart: () => void;
  onClose: () => void;
}

export function StudyResultScreen({
  result,
  wordsById,
  onRetryWrong,
  onRestart,
  onClose,
}: StudyResultScreenProps) {
  const answered = result.correct + result.wrong;
  const accuracy = answered > 0 ? Math.round((result.correct / answered) * 100) : 0;
  const uniqueWrongWords = Array.from(new Set(result.wrongWordIds))
    .map((id) => wordsById[id])
    .filter(Boolean);

  const minutes = Math.floor(result.durationSec / 60);
  const seconds = result.durationSec % 60;
  const durationLabel = minutes > 0 ? `${minutes}dk ${seconds}sn` : `${seconds}sn`;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (accuracy / 100) * circumference;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto safe-top safe-bottom animate-fade-in"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <div className="max-w-lg mx-auto px-5 py-6 flex flex-col min-h-full">
        <h1 className="text-2xl font-bold text-center mb-6">Çalışma Sonucu</h1>

        {/* Accuracy Gauge */}
        <div
          className="rounded-3xl p-6 flex flex-col items-center mb-4 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="12"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={accuracy >= 70 ? '#4EA122' : accuracy >= 40 ? '#F59E0B' : '#D9264E'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold">%{accuracy}</span>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Başarı
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 w-full mt-6">
            <div
              className="rounded-2xl p-3 text-center"
              style={{ backgroundColor: 'var(--bg-app)' }}
            >
              <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-emerald-500" />
              <div className="text-lg font-bold">{result.correct}</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Doğru
              </div>
            </div>
            <div
              className="rounded-2xl p-3 text-center"
              style={{ backgroundColor: 'var(--bg-app)' }}
            >
              <XCircle className="w-5 h-5 mx-auto mb-1 text-rose-500" />
              <div className="text-lg font-bold">{result.wrong}</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Yanlış
              </div>
            </div>
            <div
              className="rounded-2xl p-3 text-center"
              style={{ backgroundColor: 'var(--bg-app)' }}
            >
              <Clock className="w-5 h-5 mx-auto mb-1 text-sky-500" />
              <div className="text-lg font-bold">{durationLabel}</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Süre
              </div>
            </div>
          </div>
        </div>

        {/* Missed Words */}
        {uniqueWrongWords.length > 0 && (
          <div
            className="rounded-3xl p-4 mb-5 border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>
              Tekrar Etmen Gereken Kelimeler ({uniqueWrongWords.length})
            </h2>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {uniqueWrongWords.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl"
                  style={{ backgroundColor: 'var(--bg-app)' }}
                >
                  <span className="font-semibold text-sm">{w.term}</span>
                  <span className="italic text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {w.meaning}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-auto space-y-2.5 pt-2">
          {uniqueWrongWords.length > 0 && (
            <button
              type="button"
              onClick={onRetryWrong}
              className="w-full h-12 rounded-2xl font-semibold flex items-center justify-center gap-2 border active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-fg)',
              }}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Yanlışları Tekrar Çalış</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="w-full h-12 rounded-2xl font-semibold flex items-center justify-center gap-2 active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--accent-bg)',
              color: 'var(--accent-fg)',
            }}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Tekrar Başla</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full h-12 rounded-2xl font-semibold flex items-center justify-center gap-2 active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--btn-primary-bg)',
              color: 'var(--btn-primary-fg)',
            }}
          >
            <Home className="w-4 h-4" />
            <span>Çalışmayı Bitir</span>
          </button>
        </div>
      </div>
    </div>
  );
}
