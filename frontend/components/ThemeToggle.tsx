import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';
const storageKey = 'smartparking-theme';

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    const sync = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      const next: Theme = event.newValue === 'light' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try { localStorage.setItem(storageKey, next); } catch { /* Tema funciona mesmo sem armazenamento. */ }
  }

  const label = theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro';
  return <div className="theme-toolbar">
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={label}
      title={label} aria-pressed={theme === 'light'}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {theme === 'dark' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>
          : <path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z" />}
      </svg>
      <span>{theme === 'dark' ? 'Modo claro' : 'Modo escuro'}</span>
    </button>
  </div>;
}
