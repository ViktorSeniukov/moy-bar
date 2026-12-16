/**
 * Облако (Firebase) — порт раздела «облако» первой версии.
 * Firebase грузится лениво (`import()`), поэтому без облака приложение его не скачивает.
 * Внутри iframe (превью), не по http(s) и без конфига Firebase в переменных окружения облако выключено: status 'off'.
 */
import { create } from 'zustand';
import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type {
  DocumentData,
  Firestore,
  FirestoreError,
  Query,
  QueryDocumentSnapshot,
  QuerySnapshot,
  Unsubscribe,
  WriteBatch,
} from 'firebase/firestore';
import { cleanGuestName, mergeGuests, normEmail, type GuestInfo } from '../domain/guests';
import { parseBarState } from '../domain/logic';
import type { BarState, LogEntry, Recipe, StockItem } from '../domain/types';
import { lsGet, lsRemove, lsSet } from '../lib/storage';
import { pickState, setLogAuthor, useBar } from '../store/barStore';
import { useUi } from '../store/uiStore';
import {
  META_KEY,
  computeOps,
  lastWithCollection,
  mergeRemote,
  metaJson,
  type CollName,
  type LastMap,
  type SyncData,
  type SyncOp,
} from './diff';
import { BAR_KEY, LOG_LIMIT, firebaseConfig } from './firebaseConfig';
import { registerPwa } from './pwa';

/** `noaccess` — вошёл, но не владелец и не гость ни одного бара (или гостя удалили): сайт закрыт. */
export type CloudStatus = 'off' | 'loading' | 'signedout' | 'ready' | 'error' | 'noaccess';

/** Роль в открытом баре: владелец — всё, гость — только смотрит коктейли. */
export type CloudRole = 'owner' | 'guest';

export interface BarInfo {
  id: string;
  name: string;
  ownerEmail: string;
  role: CloudRole;
}

export interface CloudState {
  status: CloudStatus;
  err: string;
  /** email вошедшего, в нижнем регистре; '' если не вошёл. */
  email: string;
  /** Есть ли вошедший пользователь (для кнопки «Выйти» в состоянии ошибки и «Нет доступа»). */
  signedIn: boolean;
  /** Роль в открытом баре; null — бар не открыт. */
  role: CloudRole | null;
  isOwner: boolean;
  barName: string;
  ownerEmail: string;
  /** Гости бара (видит только владелец). */
  guests: GuestInfo[];
  /** Гость: как его назвал владелец и как он назвался сам. */
  me: { name?: string; own?: string };
  /** Все бары, к которым есть доступ. */
  bars: BarInfo[];
  currentBarId: string | null;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Пригласить гостя (только владелец). true — если получилось. */
  addGuest(email: string, name?: string): Promise<boolean>;
  /** Закрыть гостю доступ (только владелец). Подтверждение — на стороне UI. */
  removeGuest(email: string): Promise<boolean>;
  /** Имя гостя от владельца; пустое — убрать. */
  renameGuest(email: string, name: string): Promise<boolean>;
  /** Гость меняет своё имя; пустое — вернуть имя от владельца. */
  setMyName(name: string): Promise<boolean>;
  openBar(id: string): void;
  retry(): void;
}

/* ---------- Firebase: ленивые модули ---------- */

type AppMod = typeof import('firebase/app');
type FsMod = typeof import('firebase/firestore');
type AuthMod = typeof import('firebase/auth');

interface Fb {
  app: AppMod;
  fs: FsMod;
  au: AuthMod;
  fbApp: FirebaseApp;
  db: Firestore;
  auth: Auth;
}

let fb: Fb | null = null;
let fbLoading: Promise<Fb> | null = null;

async function loadFirebase(): Promise<Fb> {
  if (fb) return fb;
  if (!fbLoading) {
    fbLoading = (async () => {
      const [app, fs, au] = await Promise.all([import('firebase/app'), import('firebase/firestore'), import('firebase/auth')]);
      const fbApp = app.getApps().length ? app.getApp() : app.initializeApp(firebaseConfig!);
      let db: Firestore;
      try {
        db = fs.initializeFirestore(fbApp, {
          localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
        });
      } catch {
        try {
          db = fs.initializeFirestore(fbApp, {});
        } catch {
          db = fs.getFirestore(fbApp);
        }
      }
      const auth = au.getAuth(fbApp);
      fb = { app, fs, au, fbApp, db, auth };
      return fb;
    })();
    // при ошибке загрузки — дать «Повторить» попробовать снова
    fbLoading.catch(() => {
      fbLoading = null;
    });
  }
  return fbLoading;
}

/* ---------- состояние ---------- */

const toast = (t: string): void => useUi.getState().showToast(t);

function errCode(e: unknown): string {
  if (e && typeof e === 'object') {
    const o = e as { code?: unknown; message?: unknown };
    if (typeof o.code === 'string' && o.code) return o.code;
    if (typeof o.message === 'string') return o.message;
  }
  return String(e ?? '');
}

interface BarDoc {
  name?: string;
  owner?: string;
  ownerEmail?: string;
  /** Устарело: роль «участник» убрана, доступа не даёт. */
  members?: string[];
  guests?: string[];
  ing?: BarState['ing'];
  shop?: BarState['shop'];
  created?: number;
}

interface GuestDoc {
  name?: string;
  own?: string;
  added?: number;
}

/**
 * Пока человек — гость чужого бара, в его localStorage лежит копия этого бара.
 * Его собственные локальные данные на это время отложены сюда и возвращаются при выходе или потере доступа.
 */
export const GUEST_BACKUP_KEY = 'homebar.guestBackup';

/** Отложить свои локальные данные и очистить журнал (гостю он не нужен и не виден). */
function enterGuestMode(): void {
  const s = useBar.getState();
  if (lsGet(GUEST_BACKUP_KEY) === null) lsSet(GUEST_BACKUP_KEY, JSON.stringify(pickState(s)));
  if (s.log.length) s.replaceAll({ ...pickState(s), log: [] });
}

/** Вернуть свои локальные данные, если они были отложены. */
function leaveGuestMode(): void {
  const raw = lsGet(GUEST_BACKUP_KEY);
  if (raw === null) return;
  const st = parseBarState(raw);
  if (st) useBar.getState().replaceAll(st);
  lsRemove(GUEST_BACKUP_KEY);
}

/** Имя автора для журнала: имя из Google, иначе email. */
function authorName(u: User | null): string | null {
  if (!u) return null;
  return (u.displayName ?? '').trim() || (u.email ?? '').toLowerCase() || null;
}

/** Внутреннее состояние движка (не для React). */
const eng = {
  user: null as User | null,
  barId: null as string | null,
  role: null as CloudRole | null,
  owner: '' as string,
  /** Гости из документа бара и из подколлекции — сводятся в CloudState.guests. */
  guestEmails: [] as unknown,
  guestDocs: [] as GuestInfo[],
  last: {} as LastMap,
  unsub: [] as Unsubscribe[],
  /** Растёт при каждом stopBar(): устаревшие колбэки и запросы игнорируются. */
  session: 0,
  /** Сколько раз подряд бар открывали заново из-за permission-denied. */
  reopens: 0,
};

const set = (p: Partial<CloudState>): void => useCloud.setState(p);

function setError(err: string): void {
  set({ status: 'error', err });
}

function barData(): SyncData {
  return pickState(useBar.getState());
}

function stopBar(): void {
  for (const u of eng.unsub) {
    try {
      u();
    } catch {
      /* ignore */
    }
  }
  eng.unsub = [];
  eng.barId = null;
  eng.role = null;
  eng.owner = '';
  eng.guestEmails = [];
  eng.guestDocs = [];
  eng.last = {};
  eng.session += 1;
  set({ currentBarId: null, role: null, isOwner: false, barName: '', ownerEmail: '', guests: [], me: {} });
}

/** Сайт закрыт: вошёл, но доступа нет ни к одному бару. */
function noAccess(): void {
  stopBar();
  lsSet(BAR_KEY, '');
  leaveGuestMode();
  setLogAuthor(null);
  set({ status: 'noaccess', err: '', bars: [] });
}

/** Применить пришедшее с сервера к локальному стору. `eng.last` уже обновлён — подписка увидит пустой diff. */
function applyRemote(patch: Partial<SyncData>): void {
  const s = useBar.getState();
  const next = mergeRemote(pickState(s), patch);
  if (next) s.replaceAll(next);
}

/* ---------- бары ---------- */

async function openBar(pref: string | null): Promise<void> {
  const f = fb;
  const user = eng.user;
  if (!f || !user) return;
  stopBar();
  const my = eng.session;
  set({ status: 'loading', err: '' });
  const { fs, db } = f;
  const em = (user.email ?? '').toLowerCase();
  const bars = fs.collection(db, 'bars');
  // запросы независимы: если один отклонён (например, правила ещё старые), второй всё равно работает
  const [ownR, guestR] = await Promise.allSettled([
    fs.getDocs(fs.query(bars, fs.where('owner', '==', user.uid))),
    fs.getDocs(fs.query(bars, fs.where('guests', 'array-contains', em))),
  ]);
  if (my !== eng.session) return;
  if (ownR.status === 'rejected' && guestR.status === 'rejected') {
    setError('Не удалось получить бары: ' + errCode(ownR.reason));
    return;
  }
  const empty = { docs: [] as QueryDocumentSnapshot<DocumentData>[], metadata: { fromCache: false } };
  const own = ownR.status === 'fulfilled' ? ownR.value : empty;
  const asGuest = guestR.status === 'fulfilled' ? guestR.value : empty;
  if (ownR.status === 'rejected' || guestR.status === 'rejected') {
    console.error(ownR.status === 'rejected' ? ownR.reason : (guestR as PromiseRejectedResult).reason);
  }
  const info = (role: CloudRole) => (d: QueryDocumentSnapshot<DocumentData>): BarInfo => {
    const b = d.data() as BarDoc;
    return { id: d.id, name: b.name || 'Бар', ownerEmail: b.ownerEmail || (b.members ?? [])[0] || '', role };
  };
  const ownIds = new Set(own.docs.map((d) => d.id));
  // у гостя один бар: берём первый, где он гость (и не владелец)
  const guestBar = asGuest.docs.filter((d) => !ownIds.has(d.id)).slice(0, 1);
  const list: BarInfo[] = [...own.docs.map(info('owner')), ...guestBar.map(info('guest'))];
  set({ bars: list });
  if (!list.length) {
    if (own.metadata.fromCache || asGuest.metadata.fromCache) setError('Для первого входа нужен интернет.');
    else noAccess();
    return;
  }
  const pick = list.find((b) => b.id === pref) ?? list[0];
  eng.role = pick.role;
  if (pick.role === 'guest') {
    enterGuestMode();
    setLogAuthor(null);
  } else {
    leaveGuestMode();
    setLogAuthor(authorName(user));
  }
  set({ role: pick.role, isOwner: pick.role === 'owner' });
  lsSet(BAR_KEY, pick.id);
  listen(f, pick.id);
}

function listen(f: Fb, id: string): void {
  const { fs, db } = f;
  const my = eng.session;
  eng.barId = id;
  eng.last = {};
  set({ currentBarId: id });
  const got = new Set<string>();
  const base = fs.doc(db, 'bars', id);
  const guest = eng.role === 'guest';
  // гость не подписан на журнал: ему он закрыт
  const need = guest ? 3 : 4;

  const ready = (k: string): void => {
    got.add(k);
    if (got.size === need && useCloud.getState().status !== 'ready') {
      eng.reopens = 0;
      set({ status: 'ready', err: '' });
      // бар загружен целиком: владелец один раз добавляет лёд (R6) и отправляет в облако; гость получит готовое
      if (!guest) useBar.getState().migrateIce();
    }
  };
  const fail = (e: Pick<FirestoreError, 'code'> & { message?: string }): void => {
    if (my !== eng.session) return;
    if (e.code === 'permission-denied') {
      lsSet(BAR_KEY, '');
      eng.reopens += 1;
      if (eng.reopens > 2) {
        noAccess();
        return;
      }
      void openBar('');
    } else {
      setError('Связь с облаком потеряна: ' + (e.code || e.message || ''));
    }
  };

  eng.unsub.push(
    fs.onSnapshot(
      base,
      (s) => {
        if (my !== eng.session) return;
        if (!s.exists()) {
          fail({ code: 'permission-denied' });
          return;
        }
        const d = s.data() as BarDoc;
        const cur = useBar.getState();
        const ing = d.ing ?? cur.ing;
        const shop = d.shop ?? [];
        eng.owner = d.owner ?? '';
        eng.last = { ...eng.last, [META_KEY]: metaJson(ing, shop) };
        applyRemote({ ing, shop });
        const isOwner = !!eng.user && d.owner === eng.user.uid;
        if (isOwner && !d.ownerEmail && eng.user?.email) {
          // старые бары: запомнить email владельца, чтобы гость видел, чей это бар
          fs.updateDoc(base, { ownerEmail: eng.user.email.toLowerCase() }).catch(() => {});
        }
        eng.guestEmails = d.guests ?? [];
        set({
          barName: d.name || 'Бар',
          ownerEmail: d.ownerEmail || (d.members ?? [])[0] || '',
          guests: isOwner ? mergeGuests(eng.guestEmails, eng.guestDocs) : [],
        });
        ready('meta');
      },
      fail,
    ),
  );

  const coll = <T extends { id: string }>(c: CollName, q: Query<DocumentData>): void => {
    eng.unsub.push(
      fs.onSnapshot(
        q,
        (qs: QuerySnapshot<DocumentData>) => {
          if (my !== eng.session) return;
          const items = qs.docs.map((d) => ({ ...d.data(), id: d.id }) as unknown as T);
          eng.last = lastWithCollection(eng.last, c, items);
          applyRemote({ [c]: items } as Partial<SyncData>);
          ready(c);
        },
        fail,
      ),
    );
  };
  coll<StockItem>('stock', fs.collection(base, 'stock'));
  coll<Recipe>('rec', fs.collection(base, 'rec'));
  if (guest) {
    const em = (eng.user?.email ?? '').toLowerCase();
    eng.unsub.push(
      fs.onSnapshot(
        fs.doc(base, 'guests', em),
        (s) => {
          if (my !== eng.session) return;
          const d = (s.exists() ? s.data() : {}) as GuestDoc;
          const me: CloudState['me'] = {};
          const name = cleanGuestName(d.name);
          const own = cleanGuestName(d.own);
          if (name) me.name = name;
          if (own) me.own = own;
          set({ me });
        },
        () => {
          /* имя необязательно: без него гость видит бар как обычно */
        },
      ),
    );
    return;
  }
  coll<LogEntry>('log', fs.query(fs.collection(base, 'log'), fs.orderBy('t', 'desc'), fs.limit(LOG_LIMIT)));
  eng.unsub.push(
    fs.onSnapshot(
      fs.collection(base, 'guests'),
      (qs: QuerySnapshot<DocumentData>) => {
        if (my !== eng.session) return;
        eng.guestDocs = qs.docs.map((d) => ({ ...(d.data() as GuestDoc), email: d.id }));
        set({ guests: mergeGuests(eng.guestEmails, eng.guestDocs) });
      },
      (e: unknown) => console.error(e),
    ),
  );
}

/* ---------- запись ---------- */

function push(): void {
  const f = fb;
  const barId = eng.barId;
  // гость только смотрит: его устройство в облако ничего не пишет
  if (!f || !barId || eng.role !== 'owner' || useCloud.getState().status !== 'ready') return;
  const { ops, last } = computeOps(barData(), eng.last, LOG_LIMIT);
  eng.last = last;
  if (!ops.length) return;
  const { fs, db } = f;
  const D = (...p: string[]) => fs.doc(db, 'bars', barId, ...p);
  const write = (b: WriteBatch, op: SyncOp): void => {
    switch (op.type) {
      case 'update-meta':
        b.update(D(), { ing: op.data.ing, shop: op.data.shop });
        break;
      case 'increment':
        b.update(D(op.coll, op.id), { amt: fs.increment(op.delta) });
        break;
      case 'set':
        b.set(D(op.coll, op.id), op.data);
        break;
      case 'delete':
        b.delete(D(op.coll, op.id));
        break;
    }
  };
  for (let i = 0; i < ops.length; i += 450) {
    const b = fs.writeBatch(db);
    for (const op of ops.slice(i, i + 450)) write(b, op);
    b.commit().catch((e: unknown) => {
      console.error(e);
      toast('Облако не приняло изменения: ' + errCode(e));
    });
  }
}

/* ---------- вход ---------- */

async function signIn(): Promise<void> {
  const f = fb;
  if (!f) return;
  const { au, auth } = f;
  const p = new au.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try {
    await au.signInWithPopup(auth, p);
  } catch (e) {
    const code = errCode(e);
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(code)) {
      try {
        await au.signInWithRedirect(auth, p);
      } catch (e2) {
        toast('Не удалось войти: ' + errCode(e2));
      }
    } else if (code !== 'auth/popup-closed-by-user') {
      toast('Не удалось войти: ' + code);
    }
  }
}

/* ---------- гости ---------- */

/** Общая обёртка для записей про гостей: тост об ошибке, false — если не вышло. */
async function guestWrite(ok: string | null, run: (f: Fb, barId: string) => Promise<void>): Promise<boolean> {
  const f = fb;
  const barId = eng.barId;
  if (!f || !barId) return false;
  try {
    await run(f, barId);
    if (ok) toast(ok);
    return true;
  } catch (e) {
    toast('Не получилось: ' + errCode(e));
    return false;
  }
}

async function addGuest(email: string, name?: string): Promise<boolean> {
  if (eng.role !== 'owner') return false;
  const em = normEmail(email);
  if (!em) {
    toast('Проверьте email');
    return false;
  }
  if (em === (eng.user?.email ?? '').toLowerCase()) {
    toast('Это ваш email — вы владелец бара');
    return false;
  }
  const nm = cleanGuestName(name);
  return guestWrite('Гость приглашён: ' + (nm ?? em), async ({ fs, db }, barId) => {
    const b = fs.writeBatch(db);
    const g: GuestDoc = { added: Date.now() };
    if (nm) g.name = nm;
    b.set(fs.doc(db, 'bars', barId, 'guests', em), g, { merge: true });
    b.update(fs.doc(db, 'bars', barId), { guests: fs.arrayUnion(em) });
    await b.commit();
  });
}

async function removeGuest(email: string): Promise<boolean> {
  if (eng.role !== 'owner') return false;
  const em = email.trim().toLowerCase();
  return guestWrite('Доступ гостя закрыт', async ({ fs, db }, barId) => {
    const b = fs.writeBatch(db);
    b.update(fs.doc(db, 'bars', barId), { guests: fs.arrayRemove(em) });
    b.delete(fs.doc(db, 'bars', barId, 'guests', em));
    await b.commit();
  });
}

async function renameGuest(email: string, name: string): Promise<boolean> {
  if (eng.role !== 'owner') return false;
  const em = email.trim().toLowerCase();
  const nm = cleanGuestName(name);
  return guestWrite(null, async ({ fs, db }, barId) => {
    await fs.setDoc(fs.doc(db, 'bars', barId, 'guests', em), { name: nm ?? fs.deleteField() }, { merge: true });
  });
}

async function setMyName(name: string): Promise<boolean> {
  if (eng.role !== 'guest') return false;
  const em = (eng.user?.email ?? '').toLowerCase();
  const nm = cleanGuestName(name);
  return guestWrite(nm ? 'Имя сохранено' : 'Имя сброшено', async ({ fs, db }, barId) => {
    await fs.updateDoc(fs.doc(db, 'bars', barId, 'guests', em), { own: nm ?? fs.deleteField() });
  });
}

/* ---------- запуск ---------- */

let started = false;
let unsubAuth: Unsubscribe | null = null;

/** Облако доступно: конфиг Firebase задан, не в iframe и по http(s). */
export function cloudAllowed(): boolean {
  if (!firebaseConfig) return false;
  try {
    if (window.top !== window) return false;
  } catch {
    return false; // доступ к window.top запрещён — точно iframe
  }
  return /^https?:$/.test(location.protocol);
}

async function start(): Promise<void> {
  set({ status: 'loading', err: '' });
  let f: Fb;
  try {
    f = await loadFirebase();
  } catch (e) {
    console.error(e);
    setError('Не загрузился модуль синхронизации. Проверьте интернет.');
    return;
  }
  f.au.getRedirectResult(f.auth).catch((e: unknown) => {
    set({ err: 'Вход не удался: ' + errCode(e) });
    toast('Вход не удался: ' + errCode(e));
  });
  if (!unsubAuth) {
    unsubAuth = f.au.onAuthStateChanged(f.auth, (u) => {
      eng.user = u;
      eng.reopens = 0;
      set({ email: (u?.email ?? '').toLowerCase(), signedIn: !!u });
      if (u) void openBar(lsGet(BAR_KEY));
      else {
        stopBar();
        leaveGuestMode();
        setLogAuthor(null);
        set({ status: 'signedout', bars: [] });
      }
    });
  }
}

/** Запуск облака и PWA. Вызывается один раз из main.tsx; повторные вызовы ничего не делают. */
export function initCloud(): void {
  if (started) return;
  started = true;
  registerPwa();
  if (!cloudAllowed()) {
    set({ status: 'off' });
    return;
  }
  useBar.subscribe((s, prev) => {
    if (s.stock !== prev.stock || s.rec !== prev.rec || s.ing !== prev.ing || s.shop !== prev.shop || s.log !== prev.log) {
      try {
        push();
      } catch (e) {
        console.error(e);
      }
    }
  });
  void start();
}

/** Открыт ли бар в роли гостя (только просмотр). */
export const useIsGuest = (): boolean => useCloud((c) => c.role === 'guest');

export const useCloud = create<CloudState>()(() => ({
  status: 'off',
  err: '',
  email: '',
  signedIn: false,
  role: null,
  isOwner: false,
  barName: '',
  ownerEmail: '',
  guests: [],
  me: {},
  bars: [],
  currentBarId: null,
  signIn,
  async signOut() {
    if (fb) await fb.au.signOut(fb.auth);
  },
  addGuest,
  removeGuest,
  renameGuest,
  setMyName,
  openBar(id) {
    void openBar(id);
  },
  retry() {
    if (!started) return;
    if (eng.user && fb) void openBar(lsGet(BAR_KEY));
    else void start();
  },
}));
