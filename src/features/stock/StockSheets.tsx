import { useState } from 'react';
import { suggestOpened } from '../../domain/fridge';
import { buyLogText, ingredientOf, drinkLogText } from '../../domain/logic';
import { CATEGORIES } from '../../domain/seed';
import type { Category, IngKey, Unit } from '../../domain/types';
import { WINE_BOTTLE, WINE_GLASS, isWine } from '../../domain/wine';
import { fmt, parseNum } from '../../lib/format';
import { useBar } from '../../store/barStore';
import { toast } from '../../app/notify';
import { ConfirmButton, Field, Grid2, Hint, IngredientSelect, Muted, NEW_ING, Presets, Sheet, type Preset } from '../../ui';
import { WineFields } from './WineFields';
import { draftToWine, wineToDraft, type WineDraft } from './wineDraft';
import s from './StockSheets.module.css';

export { WineSheet } from './WineSheet';
export { FridgeSheet } from './FridgeSheet';

interface SheetBase {
  onClose: () => void;
}

/** Значение пресета в поле: точка, без лишних нулей. */
const toInput = (v: number) => fmt(v).replace(',', '.');

/** «Выпил»: списать часть остатка. */
export function UseSheet({ id, onClose }: SheetBase & { id: string }) {
  const st = useBar();
  const item = st.stock.find((x) => x.id === id);
  const u = item ? ingredientOf(st, item.ing).u : 'мл';
  const ml = u === 'мл';
  const wine = !!item && isWine(st, item.ing);
  const [v, setV] = useState(wine ? String(WINE_GLASS) : ml ? '50' : '1');
  const [markOpened, setMarkOpened] = useState(true);
  if (!item) return null;
  const n0 = parseNum(v);
  const offerOpened = suggestOpened(st, item, n0);
  const presets: Preset[] = wine
    ? [{ value: WINE_GLASS, label: 'Бокал' }, { value: 100, label: '100' }, { value: 50, label: '50' }, { value: item.amt, label: 'Всё' }]
    : ml
    ? [{ value: 25, label: '25' }, { value: 40, label: '40' }, { value: 50, label: '50' }, { value: 100, label: '100' }, { value: item.amt, label: 'Всё' }]
    : [{ value: 0.25, label: '¼' }, { value: 0.5, label: '½' }, { value: 1, label: '1' }, { value: item.amt, label: 'Всё' }];
  const submit = () => {
    const n = parseNum(v);
    if (!(n > 0)) return false;
    const txt = drinkLogText(st, item, n);
    const fx = suggestOpened(st, item, n) && markOpened ? [{ id: item.id, opened: Date.now() }] : undefined;
    toast(txt, st.applyDeltas([{ id: item.id, d: -n }], txt, 'use', fx));
  };
  return (
    <Sheet title={`Выпил: ${item.name}`} onClose={onClose} onSubmit={submit} okText="Списать">
      <Muted as="p" className={s.now}>Сейчас {fmt(item.amt)} {u}</Muted>
      <Field label={`Сколько ушло, ${u}`} htmlFor="sh-v">
        <input id="sh-v" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} />
      </Field>
      <Presets items={presets} onPick={(x) => setV(toInput(x))} />
      {offerOpened && (
        <label className={s.check}>
          <input type="checkbox" checked={markOpened} onChange={(e) => setMarkOpened(e.target.checked)} />
          Отметить бутылку вскрытой — считать срок
        </label>
      )}
    </Sheet>
  );
}

/** «Купил»: добавить к существующей позиции. */
export function BuySheet({ id, onClose }: SheetBase & { id: string }) {
  const st = useBar();
  const item = st.stock.find((x) => x.id === id);
  const u = item ? ingredientOf(st, item.ing).u : 'мл';
  const ml = u === 'мл';
  const bottle = item?.size || (item && isWine(st, item.ing) ? WINE_BOTTLE : 700);
  const [v, setV] = useState(String(ml ? bottle : 1));
  if (!item) return null;
  const presets: Preset[] = ml
    ? [{ value: bottle, label: '+1 бутылка' }, { value: bottle * 2, label: '+2 бутылки' }, { value: 100, label: '100' }, { value: 500, label: '500' }]
    : [1, 3, 5, 10].map((x) => ({ value: x, label: String(x) }));
  const submit = () => {
    const n = parseNum(v);
    if (!(n > 0)) return false;
    const txt = buyLogText(st, item, n);
    const logId = st.applyDeltas([{ id: item.id, d: n }], txt, 'buy');
    st.removeFromShop(item.ing);
    toast(txt, logId);
  };
  return (
    <Sheet title={`Купил: ${item.name}`} onClose={onClose} onSubmit={submit} okText="Добавить">
      <Field label={`Сколько добавить, ${u}`} htmlFor="sh-v">
        <input id="sh-v" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} />
      </Field>
      <Presets items={presets} onPick={(x) => setV(toInput(x))} />
    </Sheet>
  );
}

const UNITS: Unit[] = ['мл', 'шт', 'г'];

/** «Купил новое»: новая позиция, при необходимости — новый ингредиент. */
export function NewItemSheet({ pre, onClose }: SheetBase & { pre?: IngKey }) {
  const st = useBar();
  const [ing, setIng] = useState<string>(pre ?? 'gin');
  const [nn, setNn] = useState('');
  const [nu, setNu] = useState<Unit>('мл');
  const [nc, setNc] = useState<Category>('strong');
  const [name, setName] = useState(pre ? ingredientOf(st, pre).n : '');
  const [touched, setTouched] = useState(false);
  const [am, setAm] = useState(pre && ingredientOf(st, pre).u !== 'мл' ? '1' : pre && isWine(st, pre) ? String(WINE_BOTTLE) : '700');
  const [sz, setSz] = useState(pre && isWine(st, pre) ? String(WINE_BOTTLE) : '700');
  const [wd, setWd] = useState<WineDraft>(() => wineToDraft());
  const isNew = ing === NEW_ING;
  const unit = isNew ? nu : ingredientOf(st, ing).u;
  const wine = isNew ? nc === 'wine' : isWine(st, ing);

  /** Для вина — стандартная бутылка 0,75. */
  const wineBottle = () => {
    setAm(String(WINE_BOTTLE));
    setSz(String(WINE_BOTTLE));
  };
  const pick = (k: string) => {
    setIng(k);
    if (k === NEW_ING) {
      if (nc === 'wine') wineBottle();
      return;
    }
    const i = ingredientOf(st, k);
    if (!touched) setName(i.n);
    if (i.u !== 'мл') setAm('1');
    else if (i.c === 'wine') wineBottle();
  };

  const submit = () => {
    const amt = parseNum(am);
    if (isNew && !nn.trim()) {
      document.getElementById('sh-nn')?.focus();
      return false;
    }
    if (!(amt > 0)) {
      document.getElementById('sh-am')?.focus();
      return false;
    }
    const key = isNew ? st.addIngredient({ n: nn.trim(), u: nu, c: nc }) : ing;
    const nm = name.trim() || (isNew ? nn.trim() : ingredientOf(st, key).n);
    const size = unit === 'мл' ? Math.max(parseNum(sz) || 0, amt) : 0;
    const logId = useBar.getState().addStockItem({ name: nm, ing: key, amt, size, wine: wine ? draftToWine(wd) : undefined });
    toast(`Купил: ${nm}`, logId);
  };

  return (
    <Sheet title="Купил новое" onClose={onClose} onSubmit={submit} okText="Добавить">
      <Field label="Что это" htmlFor="sh-ing">
        <IngredientSelect id="sh-ing" ingredients={st.ing} withNew value={ing} onChange={(e) => pick(e.target.value)} />
      </Field>
      {isNew && (
        <div>
          <Grid2>
            <Field label="Название ингредиента" htmlFor="sh-nn">
              <input id="sh-nn" placeholder="Например, Мескаль" value={nn} onChange={(e) => setNn(e.target.value)} />
            </Field>
            <Field label="Единица" htmlFor="sh-nu">
              <select id="sh-nu" value={nu} onChange={(e) => setNu(e.target.value as Unit)}>
                {UNITS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </Field>
          </Grid2>
          <Field label="Раздел" htmlFor="sh-nc">
            <select
              id="sh-nc"
              value={nc}
              onChange={(e) => {
                const c = e.target.value as Category;
                setNc(c);
                if (c === 'wine') {
                  setNu('мл');
                  wineBottle();
                }
              }}
            >
              {(Object.keys(CATEGORIES) as Category[]).map((c) => <option key={c} value={c}>{CATEGORIES[c]}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Название / бренд" htmlFor="sh-nm">
        <input id="sh-nm" placeholder={wine ? 'Например, Tanasković Grašac' : 'Например, Tanqueray'} value={name} onChange={(e) => { setName(e.target.value); setTouched(true); }} />
      </Field>
      <Grid2>
        <Field label="Сколько есть" htmlFor="sh-am">
          <input id="sh-am" inputMode="decimal" value={am} onChange={(e) => setAm(e.target.value)} />
        </Field>
        <Field label="Объём бутылки, мл" htmlFor="sh-sz" className={unit === 'мл' ? undefined : s.hidden}>
          <input id="sh-sz" inputMode="decimal" value={sz} onChange={(e) => setSz(e.target.value)} tabIndex={unit === 'мл' ? undefined : -1} aria-hidden={unit !== 'мл'} />
        </Field>
      </Grid2>
      {wine ? <WineFields value={wd} onChange={setWd} /> : <Hint>Для штучного (лаймы, мята) объём бутылки не нужен.</Hint>}
    </Sheet>
  );
}

/** «Изменить позицию»: название, ингредиент, остаток, объём; удаление в два нажатия. */
export function EditSheet({ id, onClose }: SheetBase & { id: string }) {
  const st = useBar();
  const item = st.stock.find((x) => x.id === id);
  const [name, setName] = useState(item?.name ?? '');
  const [ing, setIng] = useState(item?.ing ?? 'gin');
  const [am, setAm] = useState(String(item?.amt ?? 0));
  const [sz, setSz] = useState(String(item?.size || 0));
  const [wd, setWd] = useState<WineDraft>(() => wineToDraft(item?.wine));
  const wine = isWine(st, ing);
  if (!item) return null;
  const pickIng = (k: string) => {
    setIng(k);
    // сменили на вино у позиции без объёма — подставим стандартную бутылку
    if (isWine(st, k) && !(parseNum(sz) > 0)) setSz(String(WINE_BOTTLE));
  };
  const submit = () => {
    const amt = parseNum(am);
    if (!(amt >= 0)) return false;
    const nm = name.trim() || item.name;
    const size = Math.max(0, parseNum(sz) || 0);
    const logId = st.updateStockItem(item.id, wine ? { name: nm, ing, amt, size, wine: draftToWine(wd) ?? null } : { name: nm, ing, amt, size });
    toast(`Изменено: ${nm}`, logId);
  };
  const del = () => {
    st.deleteStockItem(item.id);
    onClose();
    toast('Позиция удалена');
  };
  return (
    <Sheet
      title="Изменить позицию"
      onClose={onClose}
      onSubmit={submit}
      extra={<ConfirmButton confirmText="Точно удалить?" onConfirm={del}>Удалить</ConfirmButton>}
    >
      <Field label="Название" htmlFor="sh-nm">
        <input id="sh-nm" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Ингредиент" htmlFor="sh-ing">
        <IngredientSelect id="sh-ing" ingredients={st.ing} value={ing} onChange={(e) => pickIng(e.target.value)} />
      </Field>
      <Grid2>
        <Field label="Остаток" htmlFor="sh-am">
          <input id="sh-am" inputMode="decimal" value={am} onChange={(e) => setAm(e.target.value)} />
        </Field>
        <Field label="Объём бутылки, мл" htmlFor="sh-sz">
          <input id="sh-sz" inputMode="decimal" value={sz} onChange={(e) => setSz(e.target.value)} />
        </Field>
      </Grid2>
      {wine && <WineFields value={wd} onChange={setWd} />}
    </Sheet>
  );
}
