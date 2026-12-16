import { describe, expect, it } from 'vitest';
import { entriesSince, groupByDay, parseChangelog, parseCommit, scopeLabel, type RawCommit } from './changelog';

const log: RawCommit[] = [
  { h: 'c4', d: '2026-12-16T10:00:00+01:00', s: 'feat(journal): журнал изменений (#5)' },
  { h: 'c3', d: '2026-12-10T23:49:30+01:00', s: 'fix(pwa): плашка «Обновить» (#3)' },
  { h: 'c2', d: '2026-12-10T23:46:54+01:00', s: 'fix(wine)!: температура без «°C» (#2)' },
  { h: 'c1', d: '2026-12-10T23:23:37+01:00', s: 'docs: процесс изменений (#1)' },
  { h: 'c0', d: '2026-12-10T22:00:00+01:00', s: 'Раздел «Вино»: виды' },
];

describe('changelog', () => {
  it('parseCommit: тип, scope, !, без номера PR', () => {
    expect(parseCommit(log[2])).toEqual({
      hash: 'c2',
      date: '2026-12-10T23:46:54+01:00',
      type: 'fix',
      scope: 'wine',
      text: 'температура без «°C»',
      breaking: true,
    });
    expect(parseCommit({ h: 'x', d: '2026-01-01', s: 'perf: быстрее склад' })).toMatchObject({ type: 'perf', text: 'быстрее склад' });
    expect(parseCommit({ h: 'x', d: '2026-01-01', s: 'perf: быстрее' })?.scope).toBeUndefined();
  });

  it('служебные типы и старые коммиты пропускаются', () => {
    expect(parseCommit(log[3])).toBeNull();
    expect(parseCommit(log[4])).toBeNull();
    expect(parseCommit({ h: 'x', d: '', s: 'feat: (#4)' })).toBeNull();
    expect(parseChangelog(log).map((e) => e.hash)).toEqual(['c4', 'c3', 'c2']);
  });

  it('groupByDay: по дням, новые первыми', () => {
    const days = groupByDay(parseChangelog(log));
    expect(days.map((d) => [d.day, d.entries.length])).toEqual([
      ['2026-12-16', 1],
      ['2026-12-10', 2],
    ]);
  });

  it('entriesSince: только новее прошлой версии', () => {
    expect(entriesSince(log, 'c2').map((e) => e.hash)).toEqual(['c4', 'c3']);
    expect(entriesSince(log, 'c2abcdef').map((e) => e.hash)).toEqual(['c4', 'c3']);
    expect(entriesSince(log, 'c4')).toEqual([]);
    expect(entriesSince(log, 'zzz')).toEqual([]);
    expect(entriesSince(log, null)).toEqual([]);
  });

  it('scopeLabel', () => {
    expect(scopeLabel('wine')).toBe('Вино');
    expect(scopeLabel('other')).toBe('other');
    expect(scopeLabel()).toBeUndefined();
  });
});
