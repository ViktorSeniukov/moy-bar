/**
 * Гости бара (R1): имена, проверка email, что показывать гостю.
 * Чистые функции — без Firebase и React.
 */
import { sortRecipesForList } from './logic';
import type { BarState, Recipe } from './types';
import { isWine } from './wine';

/** Максимальная длина имени гостя (то же ограничение — в правилах Firestore). */
export const GUEST_NAME_MAX = 40;

const EMAIL_RE = /^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/;

/** Email в нижнем регистре без пробелов или null, если это не email (id документа гостя — email, поэтому без «/»). */
export function normEmail(email: string): string | null {
  const e = email.trim().toLowerCase();
  return EMAIL_RE.test(e) ? e : null;
}

/** Имя гостя: без лишних пробелов, не длиннее GUEST_NAME_MAX; пустое — null. */
export function cleanGuestName(name: string | null | undefined): string | null {
  const n = (name ?? '').replace(/\s+/g, ' ').trim().slice(0, GUEST_NAME_MAX).trim();
  return n || null;
}

/** Гость бара: email, имя от владельца, имя, которое гость поставил сам. */
export interface GuestInfo {
  email: string;
  /** Имя, которое задал владелец. */
  name?: string;
  /** Имя, которое задал сам гость. */
  own?: string;
}

/** Как называть гостя: его собственное имя, иначе имя от владельца, иначе email. */
export function guestLabel(g: GuestInfo): string {
  return g.own || g.name || g.email;
}

/** Список гостей из документа бара (`guests`) и документов подколлекции `guests`; порядок — как в баре. */
export function mergeGuests(emails: unknown, docs: GuestInfo[]): GuestInfo[] {
  const list = Array.isArray(emails) ? emails.filter((e): e is string => typeof e === 'string') : [];
  const by = new Map(docs.map((d) => [d.email, d]));
  return [...new Set(list)].map((email) => {
    const d = by.get(email);
    const g: GuestInfo = { email };
    const name = cleanGuestName(d?.name);
    const own = cleanGuestName(d?.own);
    if (name) g.name = name;
    if (own) g.own = own;
    return g;
  });
}

/** Цифры в шапке гостя: сколько коктейлей и шотов можно приготовить сейчас и сколько разных вин в наличии. */
export interface GuestStats {
  /** Можно приготовить сейчас: всё, кроме шотов (коктейли, лонги и прочее). */
  cocktails: number;
  /** Можно приготовить сейчас: шоты. */
  shots: number;
  /** Разные вина в наличии (остаток > 0), одинаковые названия считаются одним вином. */
  wines: number;
}

export function guestStats(state: BarState): GuestStats {
  const can = guestRecipes(state);
  const shots = can.filter((r) => r.kind === 'Шот').length;
  const wines = new Set(
    state.stock.filter((s) => s.amt > 0 && isWine(state, s.ing)).map((s) => s.name.trim().toLowerCase()),
  ).size;
  return { cocktails: can.length - shots, shots, wines };
}

/** Что видит гость в барной карте: только то, что можно приготовить из того, что есть, по алфавиту. */
export function guestRecipes(state: BarState, recipes: Recipe[] = state.rec): Recipe[] {
  return sortRecipesForList(state, recipes)
    .filter((x) => !x.miss)
    .map((x) => x.r);
}
