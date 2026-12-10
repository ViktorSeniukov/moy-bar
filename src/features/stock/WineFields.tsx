import { SWEETNESS, WINE_SCALES } from '../../domain/wine';
import type { WineSweetness } from '../../domain/types';
import { Field, Grid2 } from '../../ui';
import { Hearts } from './Hearts';
import type { WineDraft } from './wineDraft';
import s from './WineFields.module.css';

/** Поля характеристик вина в листах «Купил новое» и «Изменить позицию». */
export function WineFields({ value: d, onChange }: { value: WineDraft; onChange: (d: WineDraft) => void }) {
  const set = <K extends keyof WineDraft>(k: K, v: WineDraft[K]) => onChange({ ...d, [k]: v });
  const text = (k: keyof WineDraft, label: string, placeholder?: string, inputMode?: 'numeric' | 'decimal') => (
    <Field label={label} htmlFor={`wf-${k}`}>
      <input id={`wf-${k}`} value={d[k] as string} placeholder={placeholder} inputMode={inputMode} onChange={(e) => set(k, e.target.value)} />
    </Field>
  );
  const area = (k: keyof WineDraft, label: string, placeholder?: string) => (
    <Field label={label} htmlFor={`wf-${k}`}>
      <textarea id={`wf-${k}`} rows={3} value={d[k] as string} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />
    </Field>
  );
  const hearts = (k: 'body' | 'acid' | 'tannin' | 'rating', label: string) => (
    <div className={s.scale}>
      <span className={s.scaleLabel} aria-hidden="true">{label}</span>
      <Hearts label={label} value={d[k]} onChange={(v) => set(k, v)} />
    </div>
  );

  return (
    <fieldset className={s.box}>
      <legend className={s.legend}>Вино</legend>
      <label className={s.check}>
        <input type="checkbox" checked={d.srce} onChange={(e) => set('srce', e.target.checked)} />
        Привёз SrceVino
      </label>
      <Grid2>
        {text('producer', 'Винодельня', 'Tanasković')}
        {text('year', 'Год', '2024', 'numeric')}
      </Grid2>
      <Grid2>
        {text('country', 'Страна', 'Сербия')}
        {text('region', 'Регион', 'Fruška Gora')}
      </Grid2>
      <Grid2>
        {text('grape', 'Сорт', 'Grašac beli')}
        <Field label="Сладость" htmlFor="wf-sweet">
          <select id="wf-sweet" value={d.sweet} onChange={(e) => set('sweet', e.target.value as WineSweetness | '')}>
            <option value="">—</option>
            {(Object.keys(SWEETNESS) as WineSweetness[]).map((k) => <option key={k} value={k}>{SWEETNESS[k]}</option>)}
          </select>
        </Field>
      </Grid2>
      {hearts('rating', 'Оценка')}
      {area('notes', 'Заметки', 'Как вам, с чем пили, купить ещё?')}
      <details className={s.more}>
        <summary>Подробнее: вкус, аромат, сочетания</summary>
        {text('shade', 'Оттенок', 'светло-соломенный')}
        {text('clarity', 'Прозрачность', 'кристально чистое')}
        {WINE_SCALES.map((x) => <div key={x.key}>{hearts(x.key, x.label)}</div>)}
        {area('aroma', 'Аромат', 'Полевые цветы, яблоко, груша')}
        {area('taste', 'Вкус', 'Сбалансированное, долгое послевкусие')}
        <Grid2>
          {text('temp', 'Температура подачи, °C', '10-12')}
          {text('abv', 'Крепость, %', '12', 'decimal')}
        </Grid2>
        {area('pair', 'С чем пить (по строке на пункт)', 'Лёгкие салаты\nКурица или индейка\nРизотто')}
        {area('desc', 'Описание', 'О винодельне и сорте')}
      </details>
    </fieldset>
  );
}
