import { Settings, Search, Plus } from 'lucide-react';
import type { WordList } from '../../types';

interface ListSelectorBarProps {
  activeList: WordList | null;
  onOpenSwitcher: () => void;
  onOpenSettings?: () => void;
  onToggleSearch?: () => void;
  searchActive?: boolean;
}

export function ListSelectorBar({
  activeList,
  onOpenSwitcher,
  onOpenSettings,
  onToggleSearch,
  searchActive,
}: ListSelectorBarProps) {
  return (
    <div className="flex items-center gap-2.5 px-4 pt-3 pb-3">
      <button
        type="button"
        onClick={onOpenSwitcher}
        className="flex-1 min-w-0 h-12 rounded-2xl px-4 flex items-center gap-3 font-semibold text-base transition-transform active:scale-[0.99] shadow-xs"
        style={{
          backgroundColor: activeList ? activeList.color : 'var(--accent-bg)',
          color: activeList ? '#FFFFFF' : 'var(--accent-fg)',
        }}
      >
        {activeList ? (
          <>
            {!activeList.hideIcon && (
              <span className="text-xl leading-none shrink-0" aria-hidden="true">
                {activeList.icon}
              </span>
            )}
            <span className="truncate">{activeList.name}</span>
          </>
        ) : (
          <>
            <Plus className="w-5 h-5 shrink-0" />
            <span className="truncate">Liste Oluştur</span>
          </>
        )}
      </button>

      {onOpenSettings && (
        <button
          type="button"
          aria-label="Ayarlar"
          onClick={onOpenSettings}
          className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            color: 'var(--text-primary)',
          }}
        >
          <Settings className="w-5 h-5" strokeWidth={1.9} />
        </button>
      )}

      {onToggleSearch && (
        <button
          type="button"
          aria-label="Ara"
          onClick={onToggleSearch}
          className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform active:scale-95"
          style={{
            backgroundColor: searchActive ? 'var(--accent-bg)' : 'var(--bg-surface-elevated)',
            color: searchActive ? 'var(--accent-fg)' : 'var(--text-primary)',
          }}
        >
          <Search className="w-5 h-5" strokeWidth={1.9} />
        </button>
      )}
    </div>
  );
}
