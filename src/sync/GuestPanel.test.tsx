import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { App } from '../app/App';
import { createDemoState } from '../domain/demo';
import { guestRecipes } from '../domain/guests';
import { useBar } from '../store/barStore';
import { useCloud } from './cloud';

describe('гость и «Нет доступа»', () => {
  afterEach(() => {
    cleanup();
    useCloud.setState({ status: 'off', role: null, isOwner: false });
  });

  it('«Нет доступа»: только сообщение и «Выйти», без вкладок', () => {
    useCloud.setState({ status: 'noaccess', email: 'x@y.com', signedIn: true, role: null });
    render(<App />);
    expect(screen.getByText('Нет доступа')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Выйти' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Разделы' })).toBeNull();
  });

  it('гость: только доступные коктейли без кнопок, без вкладок и склада', () => {
    useBar.getState().replaceAll(createDemoState());
    window.location.hash = '#sklad';
    useCloud.setState({ status: 'ready', role: 'guest', isOwner: false, email: 'g@x.com', barName: 'Бар Виктора', me: { name: 'Аня' } });
    render(<App />);
    const st = useBar.getState();
    const can = guestRecipes(st);
    expect(can.length).toBeGreaterThan(0);
    expect(screen.queryByRole('navigation', { name: 'Разделы' })).toBeNull();
    expect(screen.getAllByRole('article')).toHaveLength(can.length);
    expect(screen.queryByRole('button', { name: 'Приготовил' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Рецепт' })).toBeNull();
    expect(screen.queryByText('позиций в наличии')).toBeNull();
    expect(screen.getByText('Вы в гостях')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ваше имя' })).toHaveAttribute('placeholder', 'Аня');
  });
});
