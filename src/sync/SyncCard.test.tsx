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

  it('готово, владелец: гости с двумя именами, форма приглашения', () => {
    useCloud.setState({
      status: 'ready',
      email: 'a@x.com',
      signedIn: true,
      role: 'owner',
      isOwner: true,
      guests: [
        { email: 'g@x.com', name: 'Аня', own: 'Анна' },
        { email: 'h@x.com' },
      ],
      bars: [{ id: '1', name: 'Мой бар', ownerEmail: 'a@x.com', role: 'owner' }],
      currentBarId: '1',
    });
    render(<SyncCard />);
    expect(screen.getByText('Аня')).toBeInTheDocument();
    expect(screen.getByText(/сам назвался «Анна»/)).toBeInTheDocument();
    expect(screen.getByText('h@x.com')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Убрать' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Пригласить' })).toBeInTheDocument();
    expect(screen.queryByText(/Доступ к бару есть у/)).toBeNull();
  });

  it('ошибка: текст и «Повторить»', () => {
    useCloud.setState({ status: 'error', err: 'Для первого входа нужен интернет.', signedIn: false });
    render(<SyncCard />);
    expect(screen.getByRole('alert')).toHaveTextContent('Для первого входа нужен интернет.');
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Выйти' })).toBeNull();
  });
});
