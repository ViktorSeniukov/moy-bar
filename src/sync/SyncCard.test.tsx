import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SyncBadge } from './SyncBadge';
import { SyncCard } from './SyncCard';
import { useCloud } from './cloud';

describe('SyncCard / SyncBadge', () => {
  it('облако выключено: плашки нет, в карточке текст про PWA', () => {
    useCloud.setState({ status: 'off' });
    const { container } = render(<SyncBadge />);
    expect(container).toBeEmptyDOMElement();
    render(<SyncCard />);
    expect(screen.getByText(/Работает в установленной версии приложения \(PWA\)/)).toBeInTheDocument();
  });

  it('не вошёл: кнопка входа и плашка «Только на этом устройстве»', () => {
    useCloud.setState({ status: 'signedout' });
    render(<SyncBadge />);
    render(<SyncCard />);
    expect(screen.getByText('Только на этом устройстве')).toHaveAttribute('href', '#zhurnal');
    expect(screen.getByRole('button', { name: 'Войти через Google' })).toBeInTheDocument();
  });

  it('готово, владелец: участники, форма доступа, другие бары', () => {
    useCloud.setState({
      status: 'ready',
      email: 'a@x.com',
      signedIn: true,
      isOwner: true,
      members: ['a@x.com', 'b@x.com'],
      bars: [
        { id: '1', name: 'Мой бар', ownerEmail: 'a@x.com' },
        { id: '2', name: 'Бар друга', ownerEmail: 'c@x.com' },
      ],
      currentBarId: '1',
    });
    render(<SyncCard />);
    expect(screen.getByText('(вы)', { exact: false })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Убрать' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Дать доступ' })).toBeInTheDocument();
    expect(screen.getByText(/Бар друга/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Открыть' })).toHaveLength(1);
  });

  it('ошибка: текст и «Повторить»', () => {
    useCloud.setState({ status: 'error', err: 'Для первого входа нужен интернет.', signedIn: false });
    render(<SyncCard />);
    expect(screen.getByRole('alert')).toHaveTextContent('Для первого входа нужен интернет.');
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Выйти' })).toBeNull();
  });
});
