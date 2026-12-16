import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useBar } from '../../store/barStore';
import { useCloud } from '../../sync/cloud';
import { JournalPage } from './JournalPage';

describe('JournalPage — журнал-аккордеон', () => {
  it('по умолчанию свёрнут, показывает число записей и раскрывается по клику', () => {
    useCloud.setState({ status: 'off' });
    useBar.setState({
      log: [
        { id: 'a', t: Date.now(), k: 'buy', txt: 'Купил джин', ch: [] },
        { id: 'b', t: Date.now(), k: 'mk', txt: 'Негрони', ch: [] },
      ],
    });
    const { container } = render(<JournalPage />);
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    const summary = screen.getByText('2 записи');
    fireEvent.click(summary);
    expect(details.open).toBe(true);
  });

  it('пустой журнал — подсказка без аккордеона', () => {
    useCloud.setState({ status: 'off' });
    useBar.setState({ log: [] });
    const { container } = render(<JournalPage />);
    expect(container.querySelector('details')).toBeNull();
    expect(screen.getByText(/Здесь появятся покупки/)).toBeInTheDocument();
  });
});
