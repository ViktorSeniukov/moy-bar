import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { UpdateBanner } from '../app/UpdateBanner';
import { VersionInfo } from '../features/journal/VersionInfo';
import { APP_COMMIT, CHECK_ON_SHOW_MS, checkForUpdate, shouldCheck, usePwa } from './pwa';

afterEach(() => usePwa.setState({ active: false, available: false, dismissed: false, checking: false }));

describe('shouldCheck', () => {
  it('проверяет не чаще заданного интервала', () => {
    expect(shouldCheck(1000, 0, CHECK_ON_SHOW_MS)).toBe(false);
    expect(shouldCheck(CHECK_ON_SHOW_MS, 0, CHECK_ON_SHOW_MS)).toBe(true);
    expect(shouldCheck(CHECK_ON_SHOW_MS * 3, CHECK_ON_SHOW_MS, CHECK_ON_SHOW_MS)).toBe(true);
  });
});

describe('UpdateBanner', () => {
  it('нет новой версии — плашки нет', () => {
    const { container } = render(<UpdateBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it('новая версия — плашка с «Обновить», «Позже» её прячет', () => {
    usePwa.setState({ available: true });
    render(<UpdateBanner />);
    expect(screen.getByText('Доступна новая версия')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Обновить' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Позже' }));
    expect(usePwa.getState().dismissed).toBe(true);
    expect(screen.queryByText('Доступна новая версия')).not.toBeInTheDocument();
  });
});

describe('VersionInfo', () => {
  it('показывает версию; без service worker кнопки проверки нет', () => {
    render(<VersionInfo />);
    expect(screen.getByText(new RegExp(`Версия ${APP_COMMIT}`))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Проверить обновления' })).not.toBeInTheDocument();
  });

  it('service worker есть — «Проверить обновления», при новой версии — «Обновить»', () => {
    usePwa.setState({ active: true });
    const { rerender } = render(<VersionInfo />);
    expect(screen.getByRole('button', { name: 'Проверить обновления' })).toBeInTheDocument();
    usePwa.setState({ available: true });
    rerender(<VersionInfo />);
    expect(screen.getByRole('button', { name: 'Обновить' })).toBeInTheDocument();
  });

  it('без регистрации ручная проверка отвечает «off»', async () => {
    expect(await checkForUpdate()).toBe('off');
  });
});
