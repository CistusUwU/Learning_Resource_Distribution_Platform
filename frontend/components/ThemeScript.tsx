/**
 * Inline script to prevent flash of wrong theme before React hydrates.
 * Must run before body renders.
 */
export default function ThemeScript() {
  const script = `
    (function() {
      const key = 'meded_theme';
      const stored = localStorage.getItem(key);
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = stored === 'dark' || (stored !== 'light' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
    })();
  `
  return <script dangerouslySetInnerHTML={{ __html: script }} />
}
