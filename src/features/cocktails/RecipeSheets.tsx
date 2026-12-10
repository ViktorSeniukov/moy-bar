import { useRef, useState } from 'react';
import { have, ingredientOf, missing, stockSources, type SourcePick } from '../../domain/logic';
import type { RecipeKind } from '../../domain/types';
import { fmt, parseNum } from '../../lib/format';
import { useBar } from '../../store/barStore';
import { toast } from '../../app/notify';
import { Button, Chip, ChipRow, ConfirmButton, Field, Grid2, Hint, IngredientSelect, Sheet, cx } from '../../ui';
import s from './Cocktails.module.css';

/** «Приготовил»: порции ×1–×4, что спишется, из какой бутылки, предупреждение о нехватке. */
export function MakeSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const st = useBar();
  const r = st.rec.find((x) => x.id === id);
  const [m, setM] = useState(1);
  const [pick, setPick] = useState<SourcePick>({});
  if (!r) return null;
  const short = missing(st, r, m);
  const submit = () => {
    if (short.length) return false;
    const logId = useBar.getState().makeRecipe(r.id, m, pick);
    toast(`Приготовил: ${r.name}${m > 1 ? ' ×' + m : ''}`, logId);
  };
  return (
    <Sheet title={`Приготовил: ${r.name}`} onClose={onClose} onSubmit={submit} okText="Списать со склада" okDisabled={short.length > 0}>
      <ChipRow className={s.mult} label="Сколько порций">
        {[1, 2, 3, 4].map((x) => (
          <Chip key={x} pressed={x === m} onClick={() => setM(x)}>×{x}</Chip>
        ))}
      </ChipRow>
      <ul className={cx(s.ing, s.deduct)} aria-label="Спишется со склада">
        {r.items.map((x, idx) => {
          const i = ingredientOf(st, x.i);
          const ok = have(st, x.i) + 1e-9 >= x.a * m;
          const src = stockSources(st, x.i);
          const firstOfIng = r.items.findIndex((y) => y.i === x.i) === idx;
          return (
            <li key={idx} className={ok ? s.y : x.o ? s.o : s.n}>
              <span className={s.mk} aria-hidden="true">−</span>
              <span>{i.n}</span>
              <span className={s.q}>{fmt(x.a * m)} {i.u}</span>
              {firstOfIng && src.length > 1 && (
                <select
                  className={s.src}
                  aria-label={`Из какой бутылки: ${i.n}`}
                  value={pick[x.i] ?? ''}
                  onChange={(e) => setPick((p) => ({ ...p, [x.i]: e.target.value || undefined }))}
                >
                  <option value="">Сначала початые</option>
                  {src.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} · ост. {fmt(b.amt)} {i.u}</option>
                  ))}
                </select>
              )}
            </li>
          );
        })}
      </ul>
      {short.length > 0 && (
        <p className={cx(s.st, s.warn, s.short)} role="alert">
          На ×{m} не хватает: {short.map((k) => ingredientOf(st, k).n).join(', ')}
        </p>
      )}
    </Sheet>
  );
}

const KINDS: RecipeKind[] = ['Коктейль', 'Лонг', 'Шот', 'Другое'];

interface RowState {
  key: number;
  i: string;
  a: string;
  o: boolean;
}

/** Новый рецепт / правка рецепта. */
export function RecipeSheet({ id, onClose }: { id?: string; onClose: () => void }) {
  const st = useBar();
  const r = id ? st.rec.find((x) => x.id === id) : undefined;
  const seq = useRef(0);
  const mk = (i: string, a: number, o: boolean): RowState => ({ key: ++seq.current, i, a: String(a), o });
  const [name, setName] = useState(r?.name ?? '');
  const [kind, setKind] = useState<RecipeKind>(r?.kind ?? 'Коктейль');
  const [how, setHow] = useState(r?.how ?? '');
  const [rows, setRows] = useState<RowState[]>(() => (r ? r.items.map((x) => mk(x.i, x.a, x.o)) : [mk('gin', 50, false)]));

  const patch = (key: number, p: Partial<RowState>) => setRows((rs) => rs.map((x) => (x.key === key ? { ...x, ...p } : x)));

  const submit = () => {
    const nm = name.trim();
    if (!nm) {
      document.getElementById('sh-rn')?.focus();
      return false;
    }
    const items = rows.map((x) => ({ i: x.i, a: parseNum(x.a), o: x.o })).filter((x) => x.a > 0);
    if (!items.length) return false;
    useBar.getState().saveRecipe({ id: r?.id, name: nm, kind, how: how.trim(), items });
    toast(r ? 'Рецепт сохранён' : 'Рецепт добавлен');
  };
  const del = () => {
    if (!r) return;
    useBar.getState().deleteRecipe(r.id);
    onClose();
    toast('Рецепт удалён: ' + r.name);
  };

  return (
    <Sheet
      title={r ? 'Рецепт' : 'Новый рецепт'}
      onClose={onClose}
      onSubmit={submit}
      extra={r && <ConfirmButton confirmText="Точно удалить?" onConfirm={del}>Удалить</ConfirmButton>}
    >
      <Grid2>
        <Field label="Название" htmlFor="sh-rn">
          <input id="sh-rn" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Тип" htmlFor="sh-rk">
          <select id="sh-rk" value={kind} onChange={(e) => setKind(e.target.value as RecipeKind)}>
            {KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
      </Grid2>
      <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
        <legend className={s.lab}>
          Ингредиенты <span>(опц. — гарнир, не обязателен)</span>
        </legend>
        {rows.map((x, n) => (
          <div key={x.key} className={s.irow}>
            <IngredientSelect ingredients={st.ing} aria-label={`Ингредиент ${n + 1}`} value={x.i} onChange={(e) => patch(x.key, { i: e.target.value })} />
            <input inputMode="decimal" aria-label={`Количество ${n + 1}`} value={x.a} onChange={(e) => patch(x.key, { a: e.target.value })} />
            <label className={s.opt}>
              <input type="checkbox" checked={x.o} onChange={(e) => patch(x.key, { o: e.target.checked })} />
              опц.
            </label>
            <Button size="sm" variant="ghost" icon aria-label={`Убрать ингредиент ${n + 1}`} onClick={() => setRows((rs) => rs.filter((y) => y.key !== x.key))}>×</Button>
          </div>
        ))}
      </fieldset>
      <Button size="sm" variant="ghost" className={s.addrow} onClick={() => setRows((rs) => [...rs, mk('gin', 30, false)])}>+ Ингредиент</Button>
      <Hint>Нет нужного ингредиента в списке? Добавьте его через «Купил новое» на складе.</Hint>
      <Field label="Как готовить" htmlFor="sh-rh">
        <textarea id="sh-rh" rows={3} value={how} onChange={(e) => setHow(e.target.value)} />
      </Field>
    </Sheet>
  );
}
