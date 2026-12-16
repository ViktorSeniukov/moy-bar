import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';

// Тесты правил Firestore (R1 «Гости»). Запуск: `npm run test:rules` (нужен эмулятор).

const BAR = 'bar1';
const OTHER_BAR = 'bar2';

const OWNER = { uid: 'owner-uid', email: 'owner@example.com' };
const GUEST = { uid: 'guest-uid', email: 'Guest@Example.com' }; // в токене — смешанный регистр
const GUEST2 = { uid: 'guest2-uid', email: 'guest2@example.com' };
const MEMBER = { uid: 'member-uid', email: 'member@example.com' };
const STRANGER = { uid: 'stranger-uid', email: 'stranger@example.com' };
const OTHER_OWNER = { uid: 'other-owner-uid', email: 'other@example.com' };

const guestKey = GUEST.email.toLowerCase();
const guest2Key = GUEST2.email.toLowerCase();

let env: RulesTestEnvironment;

function as(user: { uid: string; email: string }): Firestore {
  return env
    .authenticatedContext(user.uid, { email: user.email, email_verified: true })
    .firestore() as unknown as Firestore;
}

function anon(): Firestore {
  return env.unauthenticatedContext().firestore() as unknown as Firestore;
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-moy-bar',
    firestore: { rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'bars', BAR), {
      name: 'Бар',
      owner: OWNER.uid,
      ownerEmail: OWNER.email,
      members: [MEMBER.email],
      guests: [guestKey, guest2Key],
      ing: {},
      shop: [],
      created: 1,
    });
    await setDoc(doc(db, 'bars', BAR, 'stock', 's1'), { ing: 'gin', amt: 500 });
    await setDoc(doc(db, 'bars', BAR, 'rec', 'r1'), { name: 'Негрони' });
    await setDoc(doc(db, 'bars', BAR, 'log', 'l1'), { t: 1, by: 'Владелец' });
    await setDoc(doc(db, 'bars', BAR, 'guests', guestKey), { name: 'Гость', added: 1 });
    await setDoc(doc(db, 'bars', BAR, 'guests', guest2Key), { name: 'Гость 2', added: 1 });
    // чужой бар без поля guests (старый формат)
    await setDoc(doc(db, 'bars', OTHER_BAR), {
      name: 'Чужой',
      owner: OTHER_OWNER.uid,
      members: [],
      ing: {},
      shop: [],
      created: 1,
    });
  });
});

describe('владелец', () => {
  it('читает бар и все подколлекции', async () => {
    const db = as(OWNER);
    await assertSucceeds(getDoc(doc(db, 'bars', BAR)));
    await assertSucceeds(getDocs(collection(db, 'bars', BAR, 'stock')));
    await assertSucceeds(getDocs(collection(db, 'bars', BAR, 'rec')));
    await assertSucceeds(getDocs(collection(db, 'bars', BAR, 'log')));
    await assertSucceeds(getDocs(collection(db, 'bars', BAR, 'guests')));
  });

  it('пишет бар, stock, rec, log', async () => {
    const db = as(OWNER);
    await assertSucceeds(updateDoc(doc(db, 'bars', BAR), { name: 'Новый', shop: ['lime'] }));
    await assertSucceeds(setDoc(doc(db, 'bars', BAR, 'stock', 's2'), { ing: 'rum', amt: 700 }));
    await assertSucceeds(updateDoc(doc(db, 'bars', BAR, 'stock', 's1'), { amt: 450 }));
    await assertSucceeds(deleteDoc(doc(db, 'bars', BAR, 'stock', 's1')));
    await assertSucceeds(setDoc(doc(db, 'bars', BAR, 'rec', 'r2'), { name: 'Мохито' }));
    await assertSucceeds(addDoc(collection(db, 'bars', BAR, 'log'), { t: 2, by: 'Владелец' }));
  });

  it('управляет списком guests и документами гостей', async () => {
    const db = as(OWNER);
    await assertSucceeds(updateDoc(doc(db, 'bars', BAR), { guests: [guestKey, 'new@example.com'] }));
    await assertSucceeds(
      setDoc(doc(db, 'bars', BAR, 'guests', 'new@example.com'), { name: 'Новый', added: 2 }),
    );
    await assertSucceeds(updateDoc(doc(db, 'bars', BAR, 'guests', guestKey), { name: 'Переименован' }));
    await assertSucceeds(deleteDoc(doc(db, 'bars', BAR, 'guests', guest2Key)));
  });

  it('не может задать имя гостя длиннее 40 символов', async () => {
    const db = as(OWNER);
    await assertFails(updateDoc(doc(db, 'bars', BAR, 'guests', guestKey), { name: 'x'.repeat(41) }));
  });

  it('не может сменить owner', async () => {
    const db = as(OWNER);
    await assertFails(updateDoc(doc(db, 'bars', BAR), { owner: STRANGER.uid }));
  });

  it('не может удалить бар', async () => {
    await assertFails(deleteDoc(doc(as(OWNER), 'bars', BAR)));
  });

  it('не имеет доступа к чужому бару', async () => {
    const db = as(OWNER);
    await assertFails(getDoc(doc(db, 'bars', OTHER_BAR)));
    await assertFails(getDocs(collection(db, 'bars', OTHER_BAR, 'stock')));
  });
});

describe('создание бара', () => {
  it('запрещено всем', async () => {
    const data = { name: 'Мой', owner: STRANGER.uid, members: [], ing: {}, shop: [], created: 1 };
    await assertFails(setDoc(doc(as(STRANGER), 'bars', 'new-bar'), data));
    await assertFails(
      setDoc(doc(as(OWNER), 'bars', 'new-bar'), { ...data, owner: OWNER.uid }),
    );
  });
});

describe('гость', () => {
  it('читает бар, stock, rec и свой документ guests', async () => {
    const db = as(GUEST);
    await assertSucceeds(getDoc(doc(db, 'bars', BAR)));
    await assertSucceeds(getDocs(collection(db, 'bars', BAR, 'stock')));
    await assertSucceeds(getDoc(doc(db, 'bars', BAR, 'stock', 's1')));
    await assertSucceeds(getDocs(collection(db, 'bars', BAR, 'rec')));
    await assertSucceeds(getDoc(doc(db, 'bars', BAR, 'guests', guestKey)));
  });

  it('не читает журнал', async () => {
    const db = as(GUEST);
    await assertFails(getDocs(collection(db, 'bars', BAR, 'log')));
    await assertFails(getDoc(doc(db, 'bars', BAR, 'log', 'l1')));
  });

  it('не читает чужой документ guests и весь список гостей', async () => {
    const db = as(GUEST);
    await assertFails(getDoc(doc(db, 'bars', BAR, 'guests', guest2Key)));
    await assertFails(getDocs(collection(db, 'bars', BAR, 'guests')));
  });

  it('не пишет бар, stock, rec, log', async () => {
    const db = as(GUEST);
    await assertFails(updateDoc(doc(db, 'bars', BAR), { name: 'Взлом' }));
    await assertFails(updateDoc(doc(db, 'bars', BAR), { guests: [guestKey, 'friend@example.com'] }));
    await assertFails(updateDoc(doc(db, 'bars', BAR, 'stock', 's1'), { amt: 0 }));
    await assertFails(setDoc(doc(db, 'bars', BAR, 'stock', 's9'), { ing: 'rum', amt: 1 }));
    await assertFails(deleteDoc(doc(db, 'bars', BAR, 'stock', 's1')));
    await assertFails(setDoc(doc(db, 'bars', BAR, 'rec', 'r9'), { name: 'X' }));
    await assertFails(addDoc(collection(db, 'bars', BAR, 'log'), { t: 3 }));
    await assertFails(deleteDoc(doc(db, 'bars', BAR)));
  });

  it('меняет и удаляет своё имя own', async () => {
    const db = as(GUEST);
    const ref = doc(db, 'bars', BAR, 'guests', guestKey);
    await assertSucceeds(updateDoc(ref, { own: 'Вася' }));
    await assertSucceeds(updateDoc(ref, { own: 'x'.repeat(40) }));
    await assertSucceeds(updateDoc(ref, { own: deleteField() }));
  });

  it('не может задать own длиннее 40 символов или не строкой', async () => {
    const ref = doc(as(GUEST), 'bars', BAR, 'guests', guestKey);
    await assertFails(updateDoc(ref, { own: 'x'.repeat(41) }));
    await assertFails(updateDoc(ref, { own: 42 }));
  });

  it('не меняет другие поля своего документа и не удаляет его', async () => {
    const ref = doc(as(GUEST), 'bars', BAR, 'guests', guestKey);
    await assertFails(updateDoc(ref, { name: 'Сам себе' }));
    await assertFails(updateDoc(ref, { own: 'Вася', added: 99 }));
    await assertFails(deleteDoc(ref));
  });

  it('не меняет чужой документ guests и не создаёт новые', async () => {
    const db = as(GUEST);
    await assertFails(updateDoc(doc(db, 'bars', BAR, 'guests', guest2Key), { own: 'Петя' }));
    await assertFails(setDoc(doc(db, 'bars', BAR, 'guests', 'friend@example.com'), { own: 'Друг' }));
  });

  it('без подтверждённого email не считается гостем', async () => {
    const db = env
      .authenticatedContext(GUEST.uid, { email: GUEST.email, email_verified: false })
      .firestore() as unknown as Firestore;
    await assertFails(getDoc(doc(db, 'bars', BAR)));
  });

  it('удалённый гость теряет доступ, даже если его документ остался', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore;
      await updateDoc(doc(db, 'bars', BAR), { guests: [guest2Key] });
    });
    const db = as(GUEST);
    await assertFails(getDoc(doc(db, 'bars', BAR)));
    await assertFails(getDocs(collection(db, 'bars', BAR, 'stock')));
    await assertFails(getDoc(doc(db, 'bars', BAR, 'guests', guestKey)));
    await assertFails(updateDoc(doc(db, 'bars', BAR, 'guests', guestKey), { own: 'Вася' }));
  });
});

describe('нет доступа', () => {
  const cases: [string, () => Firestore][] = [
    ['бывший участник (members)', () => as(MEMBER)],
    ['не приглашённый', () => as(STRANGER)],
    ['без входа', () => anon()],
  ];

  for (const [label, db] of cases) {
    it(`${label}: ничего не читает и не пишет`, async () => {
      const d = db();
      await assertFails(getDoc(doc(d, 'bars', BAR)));
      await assertFails(getDocs(collection(d, 'bars', BAR, 'stock')));
      await assertFails(getDocs(collection(d, 'bars', BAR, 'rec')));
      await assertFails(getDocs(collection(d, 'bars', BAR, 'log')));
      await assertFails(getDoc(doc(d, 'bars', BAR, 'guests', guestKey)));
      await assertFails(updateDoc(doc(d, 'bars', BAR), { name: 'Взлом' }));
      await assertFails(updateDoc(doc(d, 'bars', BAR, 'stock', 's1'), { amt: 0 }));
      await assertFails(deleteDoc(doc(d, 'bars', BAR)));
    });
  }

  it('бар без поля guests: не приглашённый не читает, владелец читает', async () => {
    await assertFails(getDoc(doc(as(STRANGER), 'bars', OTHER_BAR)));
    await assertSucceeds(getDoc(doc(as(OTHER_OWNER), 'bars', OTHER_BAR)));
  });
});

describe('запросы приложения', () => {
  it("владелец: where('owner','==',uid) — свои проходят, чужие нет", async () => {
    const db = as(OWNER);
    await assertSucceeds(getDocs(query(collection(db, 'bars'), where('owner', '==', OWNER.uid))));
    await assertFails(getDocs(query(collection(db, 'bars'), where('owner', '==', OTHER_OWNER.uid))));
    await assertFails(getDocs(collection(db, 'bars')));
  });

  it("гость: where('guests','array-contains',email) — свой проходит, чужой нет", async () => {
    const db = as(GUEST);
    await assertSucceeds(
      getDocs(query(collection(db, 'bars'), where('guests', 'array-contains', guestKey))),
    );
    await assertFails(
      getDocs(query(collection(db, 'bars'), where('guests', 'array-contains', guest2Key))),
    );
    await assertFails(getDocs(query(collection(db, 'bars'), where('owner', '==', OWNER.uid))));
  });

  it('не приглашённый: оба запроса падают', async () => {
    const db = as(STRANGER);
    await assertFails(
      getDocs(query(collection(db, 'bars'), where('guests', 'array-contains', guestKey))),
    );
    await assertFails(getDocs(query(collection(db, 'bars'), where('owner', '==', OWNER.uid))));
  });

  it('бывший участник: запрос по members падает', async () => {
    const db = as(MEMBER);
    await assertFails(
      getDocs(query(collection(db, 'bars'), where('members', 'array-contains', MEMBER.email))),
    );
  });
});
