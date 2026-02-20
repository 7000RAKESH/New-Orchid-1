'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemeColor = 'lavender' | 'teal' | 'ocean' | 'dark';

export interface ThemeConfig {
  primary: string;
  secondary: string;
  accent: string;
  ribbonGradient: string;
  label: string;
  menuBg: string;
  cardBg: string;
  textPrimary: string;
  textSecondary: string;
  glow: string;
}

interface ThemeContextType {
  theme: ThemeColor;
  setTheme: (theme: ThemeColor) => void;
  themeConfig: ThemeConfig;
}

export const themeConfigs: Record<ThemeColor, ThemeConfig> = {
  lavender: {
    primary: '#7c6fcd',
    secondary: '#4b8db8',
    accent: '#ece9f8',
    ribbonGradient: 'linear-gradient(135deg, #3b3490 0%, #5a4fb0 40%, #7c6fcd 70%, #4b8db8 100%)',
    label: 'Lavender',
    menuBg: '#f0edf9',
    cardBg: '#faf9fe',
    textPrimary: '#2d2560',
    textSecondary: '#5a4fb0',
    glow: 'rgba(124, 111, 205, 0.6)',
  },
  teal: {
    primary: '#14b8a6',
    secondary: '#0891b2',
    accent: '#ccfbf1',
    ribbonGradient: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 40%, #0891b2 100%)',
    label: 'Teal',
    menuBg: '#f0fdfa',
    cardBg: '#f8fffe',
    textPrimary: '#0f4c44',
    textSecondary: '#0f766e',
    glow: 'rgba(20, 184, 166, 0.6)',
  },
  ocean: {
    primary: '#2563eb',
    secondary: '#7c3aed',
    accent: '#dbeafe',
    ribbonGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 40%, #7c3aed 100%)',
    label: 'Blue',
    menuBg: '#eff6ff',
    cardBg: '#f8faff',
    textPrimary: '#1e3a8a',
    textSecondary: '#2563eb',
    glow: 'rgba(37, 99, 235, 0.6)',
  },
  dark: {
    primary: '#a78bfa',
    secondary: '#60a5fa',
    accent: '#1e1b4b',
    ribbonGradient: 'linear-gradient(135deg, #0f0a1e 0%, #1a1035 40%, #2d1f5e 70%, #1a2a4e 100%)',
    label: 'Dark',
    menuBg: '#0f0c1e',
    cardBg: '#16122a',
    textPrimary: '#e9e4ff',
    textSecondary: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.6)',
  },
};

const ThemeContext = createContext<ThemeContextType>({
  theme: 'lavender',
  setTheme: () => {},
  themeConfig: themeConfigs.lavender,
});

function applyThemeToDom(theme: ThemeColor) {
  const cfg = themeConfigs[theme];
  const root = document.documentElement;

  // Remove all theme classes
  root.classList.remove('theme-lavender', 'theme-teal', 'theme-ocean', 'theme-dark');
  root.classList.add(`theme-${theme}`);

  // Apply CSS custom properties
  root.style.setProperty('--ipqc-primary', cfg.primary);
  root.style.setProperty('--ipqc-secondary', cfg.secondary);
  root.style.setProperty('--ipqc-accent', cfg.accent);
  root.style.setProperty('--ipqc-menu-bg', cfg.menuBg);
  root.style.setProperty('--ipqc-card-bg', cfg.cardBg);
  root.style.setProperty('--ipqc-text-primary', cfg.textPrimary);
  root.style.setProperty('--ipqc-text-secondary', cfg.textSecondary);
  root.style.setProperty('--ipqc-glow', cfg.glow);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeColor>('lavender');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Read persisted theme from localStorage
    const saved = localStorage.getItem('ipqc-theme') as ThemeColor | null;
    const initial: ThemeColor = saved && themeConfigs[saved] ? saved : 'lavender';
    setThemeState(initial);
    applyThemeToDom(initial);
    setMounted(true);
  }, []);

  const setTheme = (newTheme: ThemeColor) => {
    setThemeState(newTheme);
    localStorage.setItem('ipqc-theme', newTheme);
    applyThemeToDom(newTheme);
  };

  // Avoid hydration mismatch — render with default theme on server
  if (!mounted) {
    return (
      <ThemeContext.Provider value={{ theme: 'lavender', setTheme, themeConfig: themeConfigs.lavender }}>
        {children}
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themeConfig: themeConfigs[theme] }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
