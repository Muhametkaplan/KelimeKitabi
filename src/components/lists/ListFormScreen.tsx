import { useState } from 'react';
import { ArrowLeft, Check, Trash2, ChevronRight } from 'lucide-react';
import {
  LANGUAGES,
  LIST_EMOJIS,
  PALETTE_COLORS,
  type WordList,
} from '../../types';
import { ColorPicker } from '../common/ColorPicker';

interface ListFormScreenProps {
  initialList?: WordList | null;
  onSave: (data: {
    name: string;
    color: string;
    wordLang: string;
    meaningLang: string;
    icon: string;
    hideIcon: boolean;
  }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onCancel: () => void;
}

export function ListFormScreen({
  initialList,
  onSave,
  onDelete,
  onCancel,
}: ListFormScreenProps) {
  const [name, setName] = useState(initialList?.name ?? '');
  const [color, setColor] = useState<string>(
    initialList?.color ?? PALETTE_COLORS[6].hex
  );
  const [wordLang, setWordLang] = useState(initialList?.wordLang ?? '');
  const [meaningLang, setMeaningLang] = useState(initialList?.meaningLang ?? '');
  const [icon, setIcon] = useState<string>(initialList?.icon ?? '🎯');
  const [hideIcon, setHideIcon] = useState(initialList?.hideIcon ?? false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [langPickerTarget, setLangPickerTarget] = useState<'word' | 'meaning' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const canSave = name.trim().length > 0 && !saving;

  const getLangLabel = (code: string) =>
    LANGUAGES.find((l) => l.code === code)?.label ?? 'Seçilmedi';

  const handleSubmit = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        color,
        wordLang,
        meaningLang,
        icon,
        hideIcon,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto safe-top safe-bottom"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <div className="max-w-lg w-full mx-auto flex flex-col flex-1 px-4 pb-8">
        {/* Header */}
        <header className="flex items-center justify-between py-3 mb-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Geri"
              onClick={onCancel}
              className="w-10 h-10 rounded-full flex items-center justify-center active:scale-95"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <h1 className="text-xl font-semibold">
              {initialList ? 'Listeyi Düzenle' : 'Liste Oluştur'}
            </h1>
          </div>

          <button
            type="button"
            aria-label="Kaydet"
            disabled={!canSave}
            onClick={handleSubmit}
            className="w-10 h-10 rounded-full flex items-center justify-center transition-opacity active:scale-95 disabled:opacity-35"
            style={{ color: canSave ? 'var(--accent-fg)' : 'var(--text-muted)' }}
          >
            <Check className="w-6 h-6" strokeWidth={2.5} />
          </button>
        </header>

        {/* List Name Input */}
        <div className="mb-5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Liste adı"
            autoFocus={!initialList}
            className="w-full h-14 px-4 rounded-2xl border text-base outline-none transition-colors focus:border-[var(--accent-fg)]"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* Color Swatches */}
        <div className="mb-6">
          <ColorPicker value={color} onChange={setColor} />
        </div>

        {/* Languages Card */}
        <div
          className="rounded-2xl overflow-hidden mb-4 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setLangPickerTarget('word')}
            className="w-full px-4 py-4 flex items-center justify-between text-left border-b transition-colors active:opacity-75"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span className="font-medium">Kelime dili</span>
            <span className="flex items-center gap-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {getLangLabel(wordLang)}
              <ChevronRight className="w-4 h-4 opacity-60" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLangPickerTarget('meaning')}
            className="w-full px-4 py-4 flex items-center justify-between text-left transition-colors active:opacity-75"
          >
            <span className="font-medium">Karşılık dili</span>
            <span className="flex items-center gap-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {getLangLabel(meaningLang)}
              <ChevronRight className="w-4 h-4 opacity-60" />
            </span>
          </button>
        </div>

        {/* Icon Card */}
        <div
          className="rounded-2xl overflow-hidden mb-6 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setShowEmojiPicker((v) => !v)}
            className="w-full px-4 py-4 flex items-center justify-between text-left border-b transition-colors active:opacity-75"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span className="font-medium">Liste simgesi</span>
            <span className="text-2xl leading-none">{icon}</span>
          </button>

          {showEmojiPicker && (
            <div
              className="p-3 grid grid-cols-8 gap-1.5 border-b animate-fade-in"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {LIST_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    setIcon(emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="h-10 rounded-xl text-xl flex items-center justify-center transition-transform active:scale-90"
                  style={{
                    backgroundColor: icon === emoji ? 'var(--accent-bg)' : 'transparent',
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <div className="px-4 py-4 flex items-center justify-between">
            <span className="font-medium">Simgeyi gizle</span>
            <button
              type="button"
              role="switch"
              aria-checked={hideIcon}
              onClick={() => setHideIcon((v) => !v)}
              className="w-12 h-7 rounded-full p-1 transition-colors flex items-center"
              style={{
                backgroundColor: hideIcon ? color : 'var(--border-strong)',
              }}
            >
              <span
                className="w-5 h-5 rounded-full bg-white shadow-sm transition-transform"
                style={{
                  transform: hideIcon ? 'translateX(20px)' : 'translateX(0)',
                }}
              />
            </button>
          </div>
        </div>

        {/* Delete Button (edit mode) */}
        {initialList && onDelete && (
          <div className="mt-auto pt-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full h-12 rounded-2xl flex items-center justify-center gap-2 font-medium border transition-colors"
                style={{
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-border)',
                }}
              >
                <Trash2 className="w-4 h-4" />
                <span>Listeyi Sil</span>
              </button>
            ) : (
              <div
                className="rounded-2xl p-4 border space-y-3"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger-border)',
                }}
              >
                <p className="text-sm font-medium" style={{ color: 'var(--danger-fg)' }}>
                  Bu liste ve içindeki tüm kelimeler kalıcı olarak silinecek. Emin misiniz?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 h-10 rounded-xl font-medium"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(initialList.id)}
                    className="flex-1 h-10 rounded-xl font-semibold text-white"
                    style={{ backgroundColor: 'var(--danger-border)' }}
                  >
                    Evet, Sil
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Language Selector Bottom Sheet */}
      {langPickerTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center animate-fade-in"
          onClick={() => setLangPickerTarget(null)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[75vh] flex flex-col safe-bottom"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold mb-3">
              {langPickerTarget === 'word' ? 'Kelime Dili' : 'Karşılık Dili'}
            </h2>
            <div className="overflow-y-auto space-y-1 flex-1">
              {LANGUAGES.map((lang) => {
                const current = langPickerTarget === 'word' ? wordLang : meaningLang;
                const isSelected = current === lang.code;
                return (
                  <button
                    key={lang.code || 'none'}
                    type="button"
                    onClick={() => {
                      if (langPickerTarget === 'word') setWordLang(lang.code);
                      else setMeaningLang(lang.code);
                      setLangPickerTarget(null);
                    }}
                    className="w-full px-3.5 py-3 rounded-xl flex items-center justify-between text-left transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-bg)' : 'transparent',
                      color: isSelected ? 'var(--accent-fg)' : 'var(--text-primary)',
                    }}
                  >
                    <span className="font-medium">{lang.label}</span>
                    {isSelected && <Check className="w-5 h-5" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
