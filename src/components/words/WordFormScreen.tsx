import { useState } from 'react';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import {
  PALETTE_COLORS,
  WORD_TYPES,
  type Word,
  type WordList,
} from '../../types';
import { ColorPicker } from '../common/ColorPicker';

interface WordFormScreenProps {
  lists: WordList[];
  defaultListId: string;
  initialWord?: Word | null;
  onSave: (data: {
    listId: string;
    term: string;
    meaning: string;
    example: string;
    color: string;
    wordType: string;
    notes: string;
    synonym: string;
    antonym: string;
  }) => Promise<void>;
  onCancel: () => void;
}

export function WordFormScreen({
  lists,
  defaultListId,
  initialWord,
  onSave,
  onCancel,
}: WordFormScreenProps) {
  const [listId, setListId] = useState(initialWord?.listId ?? defaultListId);
  const [term, setTerm] = useState(initialWord?.term ?? '');
  const [meaning, setMeaning] = useState(initialWord?.meaning ?? '');
  const [example, setExample] = useState(initialWord?.example ?? '');
  const [color, setColor] = useState<string>(
    initialWord?.color ?? PALETTE_COLORS[0].hex
  );
  const [wordType, setWordType] = useState(initialWord?.wordType ?? '');
  const [notes, setNotes] = useState(initialWord?.notes ?? '');
  const [synonym, setSynonym] = useState(initialWord?.synonym ?? '');
  const [antonym, setAntonym] = useState(initialWord?.antonym ?? '');
  const [saving, setSaving] = useState(false);

  const selectedList = lists.find((l) => l.id === listId) ?? lists[0];
  const canSave = term.trim().length > 0 && meaning.trim().length > 0 && !saving;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSave || !selectedList) return;
    setSaving(true);
    try {
      await onSave({
        listId: selectedList.id,
        term: term.trim(),
        meaning: meaning.trim(),
        example: example.trim(),
        color,
        wordType,
        notes: notes.trim(),
        synonym: synonym.trim(),
        antonym: antonym.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text-primary)',
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto safe-top safe-bottom"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <form
        onSubmit={handleSubmit}
        className="max-w-lg w-full mx-auto flex flex-col flex-1 px-4 pb-10"
      >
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
              {initialWord ? 'Kelimeyi Düzenle' : 'Kelime Ekle'}
            </h1>
          </div>

          <button
            type="submit"
            aria-label="Kaydet"
            disabled={!canSave}
            className="w-10 h-10 rounded-full flex items-center justify-center transition-opacity active:scale-95 disabled:opacity-35"
            style={{ color: canSave ? 'var(--accent-fg)' : 'var(--text-muted)' }}
          >
            <Check className="w-6 h-6" strokeWidth={2.5} />
          </button>
        </header>

        <div className="space-y-3.5">
          {/* List Selector */}
          <div className="relative">
            <div
              className="w-full h-14 px-4 rounded-2xl border-2 flex items-center gap-2.5 pointer-events-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: selectedList?.color ?? 'var(--accent-fg)',
              }}
            >
              {selectedList && !selectedList.hideIcon && (
                <span className="text-xl leading-none">{selectedList.icon}</span>
              )}
              <span className="font-medium flex-1 truncate">
                {selectedList?.name ?? 'Liste seçin'}
              </span>
              <ChevronDown className="w-5 h-5 opacity-60" />
            </div>
            <select
              aria-label="Liste seçimi"
              value={listId}
              onChange={(e) => setListId(e.target.value)}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            >
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.hideIcon ? l.name : `${l.icon} ${l.name}`}
                </option>
              ))}
            </select>
          </div>

          {/* Core Fields */}
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Kelime"
            autoFocus={!initialWord}
            className="w-full h-14 px-4 rounded-2xl border text-base outline-none focus:border-[var(--accent-fg)]"
            style={inputStyle}
          />

          <input
            type="text"
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            placeholder="Karşılık"
            className="w-full h-14 px-4 rounded-2xl border text-base outline-none focus:border-[var(--accent-fg)]"
            style={inputStyle}
          />

          <input
            type="text"
            value={example}
            onChange={(e) => setExample(e.target.value)}
            placeholder="Örnek"
            className="w-full h-14 px-4 rounded-2xl border text-base outline-none focus:border-[var(--accent-fg)]"
            style={inputStyle}
          />

          {/* Color Tag Picker */}
          <div className="py-1.5">
            <ColorPicker value={color} onChange={setColor} />
          </div>

          {/* Word Type */}
          <div className="relative">
            <select
              aria-label="Kelime Türü"
              value={wordType}
              onChange={(e) => setWordType(e.target.value)}
              className="w-full h-14 px-4 pr-10 rounded-2xl border text-base appearance-none outline-none focus:border-[var(--accent-fg)]"
              style={{
                ...inputStyle,
                color: wordType ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              <option value="">Kelime Türü</option>
              {WORD_TYPES.filter(Boolean).map((wt) => (
                <option key={wt} value={wt}>
                  {wt}
                </option>
              ))}
            </select>
            <ChevronDown className="w-5 h-5 opacity-60 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Notes */}
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Tanım / Notlar"
            rows={2}
            className="w-full px-4 py-3.5 rounded-2xl border text-base outline-none resize-none focus:border-[var(--accent-fg)]"
            style={inputStyle}
          />

          <input
            type="text"
            value={synonym}
            onChange={(e) => setSynonym(e.target.value)}
            placeholder="Eş Anlamlı"
            className="w-full h-14 px-4 rounded-2xl border text-base outline-none focus:border-[var(--accent-fg)]"
            style={inputStyle}
          />

          <input
            type="text"
            value={antonym}
            onChange={(e) => setAntonym(e.target.value)}
            placeholder="Zıt Anlamlı"
            className="w-full h-14 px-4 rounded-2xl border text-base outline-none focus:border-[var(--accent-fg)]"
            style={inputStyle}
          />
        </div>
      </form>
    </div>
  );
}
