import { Check } from 'lucide-react';
import { PALETTE_COLORS } from '../../types';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div className="grid grid-cols-9 gap-2 py-1">
      {PALETTE_COLORS.map((color) => {
        const selected = value.toLowerCase() === color.hex.toLowerCase();
        return (
          <button
            key={color.id}
            type="button"
            aria-label={color.name}
            onClick={() => onChange(color.hex)}
            className="aspect-square w-full rounded-full flex items-center justify-center transition-transform active:scale-90 focus:outline-none"
            style={{
              backgroundColor: color.hex,
              boxShadow: selected ? `0 0 0 2px var(--bg-app), 0 0 0 4px ${color.hex}` : undefined,
            }}
          >
            {selected && <Check className="w-4 h-4 text-white stroke-[3]" />}
          </button>
        );
      })}
    </div>
  );
}
