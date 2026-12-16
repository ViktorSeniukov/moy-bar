import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { App } from '../app/App';
import { createDemoState } from '../domain/demo';
import { guestStock } from '../domain/glass';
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

  it('гость: коктейли — только доступные и без кнопок; вкладки без «Докупить»', () => {
    useBar.getState().replaceAll(createDemoState());
    window.location.hash = '#kokteili';
    useCloud.setState({ status: 'ready', role: 'guest', isOwner: false, email: 'g@x.com', barName: 'Бар Виктора', me: { name: 'Аня' } });
    render(<App />);
    const can = guestRecipes(useBar.getState());
    expect(can.length).toBeGreaterThan(0);
    const nav = screen.getAllByRole('navigation', { name: 'Разделы' })[0];
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Склад', 'Коктейли', 'Журнал']);
    expect(screen.getAllByRole('article')).toHaveLength(can.length);
    expect(screen.queryByRole('button', { name: 'Приготовил' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Рецепт' })).toBeNull();
    expect(screen.queryByText('Вы в гостях')).toBeNull();
    expect(screen.getByText('вин на выбор')).toBeInTheDocument();
    expect(screen.queryByText('рецептов доступно')).toBeNull();
  });

  it('гость: склад только для просмотра', () => {
    useBar.getState().replaceAll(createDemoState());
    window.location.hash = '#sklad';
    useCloud.setState({ status: 'ready', role: 'guest', isOwner: false, email: 'g@x.com' });
    render(<App />);
    expect(screen.getAllByRole('article').length).toBe(guestStock(useBar.getState()).length);
    expect(screen.queryByText(/\bмл\b/)).toBeNull();
    expect(screen.queryByText('Закончилось')).toBeNull();
    expect(screen.queryByText('Aperol')).toBeNull();
    expect(screen.queryByText('Лаймы')).toBeNull();
    expect(screen.getAllByRole('img', { name: 'Стопка' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('img', { name: 'Хайбол' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Выпил' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Купил' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Купил новое' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Изменить:/ })).toBeNull();
  });

  it('гость: «Докупить» по ссылке не открывается, а «Журнал» — только блок гостя', () => {
    useBar.getState().replaceAll(createDemoState());
    useCloud.setState({ status: 'ready', role: 'guest', isOwner: false, email: 'g@x.com', barName: 'Бар Виктора', me: { name: 'Аня' } });
    window.location.hash = '#dokupit';
    const { unmount } = render(<App />);
    const nav = screen.getAllByRole('navigation', { name: 'Разделы' })[0];
    expect(within(nav).getByRole('link', { name: /Коктейли/ })).toHaveAttribute('aria-current', 'page');
    unmount();
    window.location.hash = '#zhurnal';
    render(<App />);
    expect(screen.getByText('Вы в гостях')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ваше имя' })).toHaveAttribute('placeholder', 'Как вас называть');
    expect(screen.queryByText(/Аня/)).toBeNull();
    expect(screen.queryByText('За 30 дней')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Экспорт' })).toBeNull();
  });

  it('шапка: без подзаголовка; при синхронизации — только точка, иначе точка и текст', () => {
    useBar.getState().replaceAll(createDemoState());
    window.location.hash = '#sklad';
    useCloud.setState({ status: 'ready', role: 'owner', isOwner: true, email: 'o@x.com' });
    const { unmount } = render(<App />);
    expect(screen.queryByText(/Что на полке/)).toBeNull();
    const ok = screen.getByRole('link', { name: 'Синхронизировано' });
    expect(ok.textContent).toBe('');
    unmount();
    useCloud.setState({ status: 'error' });
    render(<App />);
    expect(screen.getByRole('link', { name: 'Нет связи с облаком' })).toHaveTextContent('Нет связи с облаком');
  });
});
