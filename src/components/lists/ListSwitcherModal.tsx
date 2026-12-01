import { Plus, Pencil, Check, X } from 'lucide-react';
import type { WordList } from '../../types';

interface ListSwitcherModalProps {
  lists: WordList[];
  wordCounts: Record<string, number>;
  activeListId: string | null;
  onSelect: (listId: string) => void;
  onCreateNew: () => void;
  onEdit: (list: WordList) => void;
  onClose: () => void;
}

export function ListSwitcherModal({
  lists,
  wordCounts,
  activeListId,
  onSelect,
  onCreateNew,
  onEdit,
  onClose,
}: ListSwitcherModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[82vh] flex flex-col safe-bottom"
        style={{ backgroundColor: 'var(--bg-surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Listelerim</h2>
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

        <div className="overflow-y-auto space-y-2.5 flex-1 pr-0.5">
          {lists.length === 0 ? (
            <p className="text-center py-8 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Henüz bir liste oluşturmadınız.
            </p>
          ) : (
            lists.map((list) => {
              const isSelected = list.id === activeListId;
              const count = wordCounts[list.id] ?? 0;
              return (
                <div
                  key={list.id}
                  className="flex items-center gap-2 rounded-2xl p-2 border transition-colors"
                  style={{
                    borderColor: isSelected ? list.color : 'var(--border-subtle)',
                    backgroundColor: isSelected ? 'var(--bg-surface-elevated)' : 'transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(list.id);
                      onClose();
                    }}
                    className="flex-1 min-w-0 flex items-center gap-3 px-2 py-1.5 text-left"
                  >
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0"
                      style={{ backgroundColor: list.color, color: '#FFFFFF' }}
                    >
                      {!list.hideIcon ? list.icon : list.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{list.name}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {count} kelime
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-5 h-5 shrink-0" style={{ color: list.color }} />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={`${list.name} listesini düzenle`}
                    onClick={() => {
                      onClose();
                      onEdit(list);
                    }}
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onCreateNew();
          }}
          className="mt-4 w-full h-12 rounded-2xl font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
          style={{
            backgroundColor: 'var(--btn-primary-bg)',
            color: 'var(--btn-primary-fg)',
          }}
        >
          <Plus className="w-5 h-5" />
          <span>Yeni Liste Oluştur</span>
        </button>
      </div>
    </div>
  );
}
