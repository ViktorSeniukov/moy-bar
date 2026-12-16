import { have, ingredientOf, missing } from '../../domain/logic';
import type { Recipe } from '../../domain/types';
import { fmt } from '../../lib/format';
import { useBar } from '../../store/barStore';
import { openSheet } from '../../app/sheets';
import { toast } from '../../app/notify';
import { Button, Card, Row, cx } from '../../ui';
import s from './Cocktails.module.css';

/** `readOnly` — для гостя: рецепт и отметки наличия без кнопок. */
export function RecipeCard({ recipe: r, readOnly = false }: { recipe: Recipe; readOnly?: boolean }) {
  const st = useBar();
  const m = missing(st, r);
  const ok = !m.length;
  return (
    <Card as="article" className={cx(s.rc, ok ? s.ok : m.length === 1 && s.one)}>
      <div className={s.rh}>
        <h3>{r.name}</h3>
        <span className={s.tag}>{r.kind}</span>
      </div>
      <p className={cx(s.st, ok ? s.good : s.warn)}>
        {ok ? 'Можно приготовить' : 'Не хватает: ' + m.map((i) => ingredientOf(st, i).n).join(', ')}
      </p>
      <ul className={s.ing}>
        {r.items.map((x, idx) => {
          const i = ingredientOf(st, x.i);
          const h = have(st, x.i) + 1e-9 >= x.a;
          const cls = h ? s.y : x.o ? s.o : s.n;
          return (
            <li key={idx} className={cls}>
              <span className={s.mk} aria-label={h ? 'есть' : x.o ? 'по желанию, нет' : 'нет'}>{h ? '✓' : x.o ? '·' : '✕'}</span>
              <span>
                {i.n}
                {x.o && <em> по желанию</em>}
              </span>
              <span className={s.q}>{fmt(x.a)} {i.u}</span>
            </li>
          );
        })}
      </ul>
      {r.how && <p className={s.how}>{r.how}</p>}
      {!readOnly && (
        <Row className={s.actions}>
          {ok ? (
            <Button size="sm" onClick={() => openSheet({ t: 'make', id: r.id })}>Приготовил</Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => { useBar.getState().addToShop(m); toast('Добавлено в список покупок'); }}>В список покупок</Button>
          )}
          <Button size="sm" variant="ghost" icon aria-label={`Изменить рецепт: ${r.name}`} onClick={() => openSheet({ t: 'recipe', id: r.id })}>✎</Button>
        </Row>
      )}
    </Card>
  );
}
