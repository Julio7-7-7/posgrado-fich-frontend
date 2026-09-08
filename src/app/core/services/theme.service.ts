import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'fich-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  isDark = signal(false);

  private media: MediaQueryList | null = null;

  constructor() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    this.media = window.matchMedia('(prefers-color-scheme: dark)');
    this.apply(this.readStored() ?? this.media.matches);
    this.media.addEventListener('change', (e) => {
      if (!localStorage.getItem(STORAGE_KEY)) this.apply(e.matches);
    });
  }

  toggle(): void {
    this.apply(!this.isDark());
    localStorage.setItem(STORAGE_KEY, this.isDark() ? 'dark' : 'light');
  }

  private readStored(): boolean | null {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'dark') return true;
    if (value === 'light') return false;
    return null;
  }

  private apply(dark: boolean): void {
    this.isDark.set(dark);
    const el = document.documentElement;
    el.setAttribute('data-theme', dark ? 'dark' : 'light');
    el.style.colorScheme = dark ? 'dark' : 'light';
  }
}