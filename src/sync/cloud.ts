/**
 * Облако (Firebase) — порт раздела «облако» первой версии.
 * Firebase грузится лениво (`import()`), поэтому без облака приложение его не скачивает.
 * Внутри iframe (превью), не по http(s) и без конфига Firebase в переменных окружения облако выключено: status 'off'.
 */
import { create } from 'zustand';
import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { DocumentData, Firestore, FirestoreError, Query, QuerySnapshot, Unsubscribe, WriteBatch } from 'firebase/firestore';
import type { BarState, LogEntry, Recipe, StockItem } from '../domain/types';
import { lsGet, lsSet } from '../lib/storage';
import { pickState, useBar } from '../store/barStore';
import { useUi } from '../store/uiStore';
import {
  META_KEY,
  clean,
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

export type CloudStatus = 'off' | 'loading' | 'signedout' | 'ready' | 'error';

export interface BarInfo {
  id: string;
  name: string;
  /** Первый участник — владелец. */
  ownerEmail: string;
}

export interface CloudState {
  status: CloudStatus;
  err: string;
  /** email вошедшего, в нижнем регистре; '' если не вошёл. */
  email: string;
  /** Есть ли вошедший пользователь (для кнопки «Выйти» в состоянии ошибки). */
  signedIn: boolean;
  isOwner: boolean;
  barName: string;
  members: string[];
  /** Все бары, к которым есть доступ. */
  bars: BarInfo[];
  currentBarId: string | null;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Выдать доступ (только владелец). true — если получилось. */
  addMember(email: string): Promise<boolean>;
  /** Убрать доступ (только владелец). Подтверждение — на стороне UI. */
  removeMember(email: string): Promise<boolean>;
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
  members?: string[];
  ing?: BarState['ing'];
  shop?: BarState['shop'];
  created?: number;
}

/** Внутреннее состояние движка (не для React). */
const eng = {
  user: null as User | null,
  barId: null as string | null,
  owner: '' as string,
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
  eng.owner = '';
  eng.last = {};
  eng.session += 1;
  set({ currentBarId: null, members: [], isOwner: false, barName: '' });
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
  let snap: QuerySnapshot<DocumentData>;
  try {
    snap = await fs.getDocs(fs.query(fs.collection(db, 'bars'), fs.where('members', 'array-contains', em)));
  } catch (e) {
    if (my === eng.session) setError('Не удалось получить бары: ' + errCode(e));
    return;
  }
  if (my !== eng.session) return;
  const bars: BarInfo[] = snap.docs.map((d) => {
    const b = d.data() as BarDoc;
    return { id: d.id, name: b.name || 'Бар', ownerEmail: (b.members ?? [])[0] ?? '' };
  });
  set({ bars });
  let id: string;
  if (snap.docs.length) {
    const pick =
      snap.docs.find((d) => d.id === pref) ??
      snap.docs.find((d) => (d.data() as BarDoc).owner !== user.uid) ??
      snap.docs[0];
    id = pick.id;
  } else if (snap.metadata.fromCache) {
    setError('Для первого входа нужен интернет.');
    return;
  } else {
    try {
      id = await createBar(f, user, em);
    } catch (e) {
      if (my === eng.session) setError('Не удалось создать бар: ' + errCode(e));
      return;
    }
    if (my !== eng.session) return;
    set({ bars: [...useCloud.getState().bars, { id, name: 'Мой бар', ownerEmail: em }] });
  }
  lsSet(BAR_KEY, id);
  listen(f, id);
}

/** Новый бар из локальных данных. Порядок важен для правил: сначала документ бара, потом подколлекции. */
async function createBar(f: Fb, user: User, em: string): Promise<string> {
  const { fs, db } = f;
  const st = barData();
  const ref = fs.doc(fs.collection(db, 'bars'));
  await fs.setDoc(ref, {
    name: 'Мой бар',
    owner: user.uid,
    members: [em],
    ing: clean(st.ing),
    shop: clean(st.shop),
    created: Date.now(),
  });
  const items: [CollName, { id: string }][] = [
    ...st.stock.map((o): [CollName, StockItem] => ['stock', o]),
    ...st.rec.map((o): [CollName, Recipe] => ['rec', o]),
    ...st.log.slice(0, LOG_LIMIT).map((o): [CollName, LogEntry] => ['log', o]),
  ];
  for (let i = 0; i < items.length; i += 400) {
    const b = fs.writeBatch(db);
    for (const [c, o] of items.slice(i, i + 400)) b.set(fs.doc(db, 'bars', ref.id, c, o.id), clean(o));
    await b.commit();
  }
  return ref.id;
}

function listen(f: Fb, id: string): void {
  const { fs, db } = f;
  const my = eng.session;
  eng.barId = id;
  eng.last = {};
  set({ currentBarId: id });
  const got = new Set<string>();
  const base = fs.doc(db, 'bars', id);

  const ready = (k: string): void => {
    got.add(k);
    if (got.size === 4 && useCloud.getState().status !== 'ready') {
      eng.reopens = 0;
      set({ status: 'ready', err: '' });
    }
  };
  const fail = (e: Pick<FirestoreError, 'code'> & { message?: string }): void => {
    if (my !== eng.session) return;
    if (e.code === 'permission-denied') {
      lsSet(BAR_KEY, '');
      eng.reopens += 1;
      if (eng.reopens > 2) {
        stopBar();
        setError('Нет доступа к бару.');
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
        set({
          barName: d.name || 'Бар',
          members: d.members ?? [],
          isOwner: !!eng.user && d.owner === eng.user.uid,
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
  coll<LogEntry>('log', fs.query(fs.collection(base, 'log'), fs.orderBy('t', 'desc'), fs.limit(LOG_LIMIT)));
}

/* ---------- запись ---------- */

function push(): void {
  const f = fb;
  const barId = eng.barId;
  if (!f || !barId || useCloud.getState().status !== 'ready') return;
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

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function changeMembers(email: string, add: boolean): Promise<boolean> {
  const f = fb;
  const barId = eng.barId;
  if (!f || !barId) return false;
  const em = email.trim().toLowerCase();
  if (add && !EMAIL_RE.test(em)) {
    toast('Проверьте email');
    return false;
  }
  const { fs, db } = f;
  try {
    await fs.updateDoc(fs.doc(db, 'bars', barId), { members: add ? fs.arrayUnion(em) : fs.arrayRemove(em) });
    toast(add ? 'Доступ выдан: ' + em : 'Доступ убран');
    return true;
  } catch (e) {
    toast('Не получилось: ' + errCode(e));
    return false;
  }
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

export const useCloud = create<CloudState>()(() => ({
  status: 'off',
  err: '',
  email: '',
  signedIn: false,
  isOwner: false,
  barName: '',
  members: [],
  bars: [],
  currentBarId: null,
  signIn,
  async signOut() {
    if (fb) await fb.au.signOut(fb.auth);
  },
  addMember: (email) => changeMembers(email, true),
  removeMember: (email) => changeMembers(email, false),
  openBar(id) {
    void openBar(id);
  },
  retry() {
    if (!started) return;
    if (eng.user && fb) void openBar(lsGet(BAR_KEY));
    else void start();
  },
}));
