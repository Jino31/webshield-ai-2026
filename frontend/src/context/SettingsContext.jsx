/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

// All user settings live here, are saved in the browser (localStorage),
// and are available on every page through useSettings().
const STORAGE_KEY = 'ws:settings';

export const DEFAULT_SETTINGS = {
  theme: 'system',            // 'light' | 'dark' | 'system'
  showTechnicalDetails: false, // open "technical details" on scan results by default
  shareScanWithAssistant: true, // let ShieldSense see your latest scan result
  fontFamily: 'default',       // see FONT_OPTIONS
  fontSize: 'medium',          // see SIZE_OPTIONS
  reduceMotion: false          // turn off animations on every page
};

// Fonts use system font stacks, so they work offline and need no downloads.
export const FONT_OPTIONS = [
  { value: 'default', label: 'Inter / System', css: '"Inter", ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif', desc: 'Clean and modern' },
  { value: 'serif', label: 'Serif', css: 'Georgia, "Times New Roman", serif', desc: 'Classic, like a book' },
  { value: 'mono', label: 'Monospace', css: 'ui-monospace, Consolas, "Liberation Mono", monospace', desc: 'Technical look' },
  { value: 'readable', label: 'Easy to read', css: 'Verdana, Tahoma, "DejaVu Sans", sans-serif', desc: 'Wider letters and spacing' },
  { value: 'rounded', label: 'Rounded', css: 'ui-rounded, "Nunito", "Trebuchet MS", "Segoe UI", sans-serif', desc: 'Soft and friendly' }
];
export const SIZE_OPTIONS = [
  { value: 'small', label: 'Small', px: 14 },
  { value: 'medium', label: 'Medium', px: 16 },
  { value: 'large', label: 'Large', px: 18 },
  { value: 'xlarge', label: 'Extra large', px: 20 }
];

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  // Follow the operating system's light/dark setting when theme = 'system'
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;

  // Apply the theme to <html data-theme="..."> — index.css does the rest
  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolvedTheme === 'dark' ? '#0b1220' : '#f4f6fb');
  }, [resolvedTheme]);

  // Apply font, text size and motion to <html> — index.css does the rest, so every page follows
  useEffect(() => {
    const root = document.documentElement;
    const font = FONT_OPTIONS.some((f) => f.value === settings.fontFamily) ? settings.fontFamily : 'default';
    const size = SIZE_OPTIONS.some((z) => z.value === settings.fontSize) ? settings.fontSize : 'medium';
    root.dataset.font = font;
    root.dataset.size = size;
    root.dataset.motion = settings.reduceMotion ? 'reduce' : 'full';
  }, [settings.fontFamily, settings.fontSize, settings.reduceMotion]);

  // Save every change
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* private mode etc. */ }
  }, [settings]);

  const value = useMemo(() => ({
    settings,
    resolvedTheme,
    updateSetting: (key, val) => setSettings((s) => ({ ...s, [key]: val })),
    toggleTheme: () => setSettings((s) => ({ ...s, theme: resolvedTheme === 'dark' ? 'light' : 'dark' })),
    resetSettings: () => setSettings(DEFAULT_SETTINGS)
  }), [settings, resolvedTheme]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
