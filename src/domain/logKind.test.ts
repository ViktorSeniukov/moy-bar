import { describe, expect, it } from 'vitest';
import { logLabel, logTone } from './logKind';

describe('logKind', () => {
  it('подписи всех типов', () => {
    expect(logLabel('buy')).toBe('Купил');
    expect(logLabel('use')).toBe('Выпил');
    expect(logLabel('mk')).toBe('Коктейль');
    expect(logLabel('ed')).toBe('Правка');
    expect(logLabel('add')).toBe('Новая позиция');
    expect(logLabel('del')).toBe('Удаление');
  });

  it('тоны всех типов', () => {
    expect(logTone({ k: 'buy' })).toBe('plus');
    expect(logTone({ k: 'add' })).toBe('plus');
    expect(logTone({ k: 'use' })).toBe('minus');
    expect(logTone({ k: 'mk' })).toBe('minus');
    expect(logTone({ k: 'ed' })).toBe('edit');
    expect(logTone({ k: 'del' })).toBe('del');
  });

  it('отменённая запись — off при любом типе', () => {
    for (const k of ['buy', 'use', 'mk', 'ed', 'add', 'del', 'zzz']) expect(logTone({ k, u: 1 })).toBe('off');
  });

  it('незнакомый тип — без ошибок', () => {
    for (const k of ['zzz', '', 'toString', '__proto__', 'constructor']) {
      expect(logLabel(k)).toBe('Запись');
      expect(logTone({ k })).toBe('other');
    }
  });
});
