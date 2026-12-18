import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useBar } from '../../store/barStore';
import { useCloud } from '../../sync/cloud';
import { JournalPage } from './JournalPage';

/** Подменяет matchMedia: mobile=true — узкий экран. */
function screenIs(mobile: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: mobile,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function withLog() {
  useCloud.setState({ status: 'off' });
  useBar.setState({
    log: [
      { id: 'a', t: Date.now(), k: 'buy', txt: 'Купил джин', ch: [] },
      { id: 'b', t: Date.now(), k: 'mk', txt: 'Негрони', ch: [] },
    ],
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('JournalPage — журнал-аккордеон на мобилке', () => {
  it('на телефоне свёрнут, показывает число записей и раскрывается по клику', () => {
    screenIs(true);
    withLog();
    const { container } = render(<JournalPage />);
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    fireEvent.click(screen.getByText('2 записи'));
    expect(details.open).toBe(true);
  });

  it('на широком экране — сразу список, без аккордеона', () => {
    screenIs(false);
    withLog();
    const { container } = render(<JournalPage />);
    expect(container.querySelector('details')).toBeNull();
    expect(screen.getByText('Купил джин')).toBeVisible();
  });

  it('пустой журнал — подсказка без аккордеона', () => {
    screenIs(true);
    useCloud.setState({ status: 'off' });
    useBar.setState({ log: [] });
    const { container } = render(<JournalPage />);
    expect(container.querySelector('details')).toBeNull();
    expect(screen.getByText(/Здесь появятся покупки/)).toBeInTheDocument();
  });
});

describe('JournalPage — автор записи', () => {
  it('показывает автора, если он есть, и ничего — без него', () => {
    screenIs(false);
    useCloud.setState({ status: 'off' });
    useBar.setState({
      log: [
        { id: 'a', t: Date.now(), k: 'buy', txt: 'Купил джин', ch: [], by: 'Виктор' },
        { id: 'b', t: Date.now(), k: 'mk', txt: 'Негрони', ch: [] },
      ],
    });
    const { container } = render(<JournalPage />);
    expect(screen.getByText('· Виктор', { exact: false })).toBeInTheDocument();
    expect(container.textContent?.match(/Виктор/g)).toHaveLength(1);
  });
});

describe('JournalPage — цветной бейдж типа записи (R3)', () => {
  function badges() {
    return Array.from(document.querySelectorAll<HTMLElement>('[data-tone]')).map((b) => [b.textContent, b.dataset.tone]);
  }

  it('подпись и тон по типу; отменённая — серая с типом; незнакомый тип — без падения', () => {
    screenIs(false);
    useCloud.setState({ status: 'off' });
    useBar.setState({
      log: [
        { id: 'a', t: Date.now(), k: 'buy', txt: 'Купил джин', ch: [] },
        { id: 'b', t: Date.now(), k: 'mk', txt: 'Негрони', ch: [] },
        { id: 'c', t: Date.now(), k: 'ed', txt: 'Правка джина', ch: [] },
        { id: 'd', t: Date.now(), k: 'del', txt: 'Удалён ром', ch: [] },
        { id: 'e', t: Date.now(), k: 'use', txt: 'Выпил виски', ch: [], u: 1 },
        { id: 'f', t: Date.now(), k: 'zzz' as never, txt: 'Странная запись', ch: [] },
      ],
    });
    render(<JournalPage />);
    expect(badges()).toEqual([
      ['Купил', 'plus'],
      ['Коктейль', 'minus'],
      ['Правка', 'edit'],
      ['Удаление', 'del'],
      ['Выпил', 'off'],
      ['Запись', 'other'],
    ]);
    expect(screen.getByText('Странная запись')).toBeInTheDocument();
  });

  it('тип больше не дублируется в строке с датой', () => {
    screenIs(false);
    useCloud.setState({ status: 'off' });
    useBar.setState({ log: [{ id: 'a', t: Date.now(), k: 'buy', txt: 'Джин', ch: [], by: 'Виктор' }] });
    const { container } = render(<JournalPage />);
    expect(container.textContent?.match(/Купил/g)).toHaveLength(1);
  });
});
