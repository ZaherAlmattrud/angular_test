import { DOCUMENT } from '@angular/common';
import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import type { ResolvedTheme, ThemeMode } from './theme.types';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly destroyRef = inject(DestroyRef);
  private readonly storageKey = 'moe-starter-theme-mode';
  private readonly mediaQuery = this.window?.matchMedia?.(
    '(prefers-color-scheme: dark)',
  );

  private readonly systemPrefersDark = signal(
    this.mediaQuery?.matches ?? false,
  );

  private readonly modeState = signal<ThemeMode>(this.readInitialMode());
  readonly mode = this.modeState.asReadonly();

  readonly resolvedTheme = computed<ResolvedTheme>(() => {
    const mode = this.mode();
    if (mode === 'system') {
      return this.systemPrefersDark() ? 'dark' : 'light';
    }
    return mode;
  });

  readonly isDark = computed(() => this.resolvedTheme() === 'dark');

  constructor() {
    this.applyTheme();
    this.mediaQuery?.addEventListener('change', this.onSystemThemeChange);
    this.destroyRef.onDestroy(() => {
      this.mediaQuery?.removeEventListener('change', this.onSystemThemeChange);
    });
  }

  setMode(mode: ThemeMode): void {
    this.modeState.set(mode);

    try {
      this.window?.localStorage.setItem(this.storageKey, mode);
    } catch {
      // Theme switching still works if browser storage is unavailable.
    }

    this.applyTheme();
  }

  toggle(): void {
    this.setMode(this.isDark() ? 'light' : 'dark');
  }

  private readonly onSystemThemeChange = (event: MediaQueryListEvent): void => {
    this.systemPrefersDark.set(event.matches);
    if (this.mode() === 'system') {
      this.applyTheme();
    }
  };

  private readInitialMode(): ThemeMode {
    try {
      const saved = this.window?.localStorage.getItem(this.storageKey);
      if (saved === 'system' || saved === 'light' || saved === 'dark') return saved;
    } catch {
      // The app still starts in light mode when storage is unavailable.
    }
    return 'light';
  }

  private applyTheme(): void {
    const theme = this.resolvedTheme();
    const root = this.document.documentElement;

    root.dataset['theme'] = theme;
    root.style.colorScheme = theme;
  }
}
