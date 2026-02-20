'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemeColor = 'lavender' | 'teal' | 'ocean' | 'emerald' | 'rose';

interface ThemeContextType {
  theme: ThemeColor;
  setTheme: (theme: ThemeColor) => void;
  themeConfig: {
    primary: string;
    secondary: string;
    accent: string;
    ribbonGradient: string;
    label: string;
  };
}

const themeConfigs: Record<ThemeColor, { primary: string; secondary: string; accent: string; ribbonGradient: string; label: string }> = {
  lavender: {
    primary: '#7c6fcd',
    secondary: '#4b8db8',
    accent: '#e8e4f8',
    ribbonGradient: 'linear-gradient(135deg, #3b3490 0%, #5a4fb0 40%, #7c6fcd 70%, #4b8db8 100%)',
    label: 'Lavender',
  },
  teal: {
    primary: '#14b8a6',
    secondary: '#0891b2',
    accent: '#ccfbf1',
    ribbonGradient: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 40%, #0891b2 100%)',
    label: 'Teal',
  },
  ocean: {
    primary: '#2563eb',
    secondary: '#7c3aed',
    accent: '#dbeafe',
    ribbonGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 40%, #7c3aed 100%)',
    label: 'Ocean',
  },
  emerald: {
    primary: '#059669',
    secondary: '#d97706',
    accent: '#d1fae5',
    ribbonGradient: 'linear-gradient(135deg, #064e3b 0%, #059669 40%, #d97706 100%)',
    label: 'Emerald',
  },
  rose: {
    primary: '#e11d48',
    secondary: '#7c3aed',
    accent: '#ffe4e6',
    ribbonGradient: 'linear-gradient(135deg, #881337 0%, #e11d48 40%, #7c3aed 100%)',
    label: 'Rose',
  },
};

const ThemeContext = createContext<ThemeContextType>({
  theme: 'lavender',
  setTheme: () => {},
  themeConfig: themeConfigs.lavender,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeColor>('lavender');

  const setTheme = (newTheme: ThemeColor) => {
    setThemeState(newTheme);
    // Update CSS class on root
    const root = document.documentElement;
    root.classList.remove('theme-lavender', 'theme-teal', 'theme-ocean', 'theme-emerald', 'theme-rose');
    root.classList.add(`theme-${newTheme}`);
  };

  useEffect(() => {
    document.documentElement.classList.add('theme-lavender');
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themeConfig: themeConfigs[theme] }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
export { themeConfigs };
