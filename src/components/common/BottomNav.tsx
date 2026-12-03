import { BookMarked, GraduationCap, BarChart3, User } from 'lucide-react';

export type MainTab = 'words' | 'study' | 'stats' | 'profile';

interface BottomNavProps {
  activeTab: MainTab;
  onChange: (tab: MainTab) => void;
  profileAlert?: boolean;
}

const TABS: { id: MainTab; label: string; icon: typeof BookMarked }[] = [
  { id: 'words', label: 'Kelimelerim', icon: BookMarked },
  { id: 'study', label: 'Çalışma', icon: GraduationCap },
  { id: 'stats', label: 'İstatistik', icon: BarChart3 },
  { id: 'profile', label: 'Profil', icon: User },
];

export function BottomNav({ activeTab, onChange, profileAlert = false }: BottomNavProps) {
  return (
    <nav
      aria-label="Ana menü"
      className="fixed bottom-0 left-0 right-0 z-30 border-t safe-bottom"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 px-4 pt-2 pb-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          const showDot = id === 'profile' && profileAlert;
          return (
            <button
              key={id}
              type="button"
              aria-label={label}
              onClick={() => onChange(id)}
              className="flex flex-col items-center justify-center py-1 transition-all active:scale-95"
            >
              <span
                className="relative w-14 h-11 rounded-2xl flex items-center justify-center transition-colors duration-200"
                style={{
                  backgroundColor: isActive ? 'var(--accent-bg)' : 'transparent',
                  color: isActive ? 'var(--accent-fg)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="w-6 h-6" strokeWidth={isActive ? 2.2 : 1.8} />
                {showDot && (
                  <span
                    className="absolute top-2 right-3 w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--danger-border)' }}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
