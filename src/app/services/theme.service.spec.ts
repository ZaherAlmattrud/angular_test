import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeService } from './theme.service';

describe('ThemeService startup', () => {
  afterEach(() => TestBed.resetTestingModule());

  function start(stored: string | null, systemDark = false) {
    const document = {
      documentElement: { dataset: {}, style: {} },
      defaultView: {
        localStorage: { getItem: vi.fn(() => stored), setItem: vi.fn() },
        matchMedia: () => ({ matches: systemDark, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
      },
    };
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: document }] });
    return { theme: TestBed.inject(ThemeService), document };
  }

  it('starts in light mode when no preference has been saved', () => {
    const { theme, document } = start(null, true);
    expect(theme.mode()).toBe('light');
    expect(document.documentElement.dataset).toEqual({ theme: 'light' });
  });

  it('restores a saved dark preference and persists a new selection', () => {
    const { theme, document } = start('dark');
    expect(theme.resolvedTheme()).toBe('dark');
    theme.setMode('light');
    expect(document.defaultView.localStorage.setItem).toHaveBeenCalledWith('moe-starter-theme-mode', 'light');
    expect(document.documentElement.dataset).toEqual({ theme: 'light' });
  });

  it('restores system mode and uses the device preference', () => {
    const { theme } = start('system', true);
    expect(theme.mode()).toBe('system');
    expect(theme.resolvedTheme()).toBe('dark');
  });
});
