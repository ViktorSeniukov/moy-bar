import { Chip, ChipRow } from './Chip';
import s from './Presets.module.css';

export interface Preset {
  value: number;
  label: string;
}

/** Быстрые значения под полем ввода. */
export function Presets({ items, onPick }: { items: Preset[]; onPick: (v: number) => void }) {
  return (
    <ChipRow className={s.presets} label="Быстрый выбор">
      {items.map((p) => (
        <Chip key={p.label} onClick={() => onPick(p.value)}>
          {p.label}
        </Chip>
      ))}
    </ChipRow>
  );
}
