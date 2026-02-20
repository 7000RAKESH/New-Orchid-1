'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme, ThemeColor, themeConfigs } from '@/lib/theme-context';
import { Bell, Settings, User, ChevronDown, Palette, LogOut, Search, Menu, X } from 'lucide-react';

const themeColors: { key: ThemeColor; color: string }[] = [
  { key: 'lavender', color: '#7c6fcd' },
  { key: 'teal', color: '#14b8a6' },
  { key: 'ocean', color: '#2563eb' },
  { key: 'emerald', color: '#059669' },
  { key: 'rose', color: '#e11d48' },
];

export function Ribbon() {
  const { theme, setTheme, themeConfig } = useTheme();
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <div
      className="ipqc-ribbon w-full"
      style={{
        background: themeConfig.ribbonGradient,
        boxShadow: `0 4px 20px rgba(60, 50, 140, 0.4)`,
      }}
    >
      <div className="flex items-center justify-between px-4 py-2">
        {/* Left: Logo + Title */}
        <div className="flex items-center gap-3">
          {/* Lab Iconics Logo */}
          <motion.div
            whileHover={{ scale: 1.05, rotate: 2 }}
            className="flex items-center"
          >
            {/* SVG Recreation of Lab Iconics Logo */}
            <div className="flex items-center gap-2">
              <div className="relative w-10 h-10 flex-shrink-0">
                <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-lg">
                  {/* Top-left orange square */}
                  <rect x="0" y="0" width="20" height="20" rx="3" fill="#F97316" />
                  {/* Top-right green square */}
                  <rect x="22" y="0" width="26" height="26" rx="3" fill="#22C55E" />
                  {/* Bottom-left blue square */}
                  <rect x="0" y="22" width="26" height="26" rx="3" fill="#3B82F6" />
                  {/* Bottom-right teal square */}
                  <rect x="28" y="28" width="20" height="20" rx="3" fill="#14B8A6" />
                  {/* Center white L */}
                  <text x="6" y="17" fill="white" fontSize="14" fontWeight="bold" fontFamily="Arial">L</text>
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="text-white font-bold text-lg leading-tight tracking-wide drop-shadow-md">
                  LAB ICONICS
                </span>
                <span
                  className="text-xs font-semibold tracking-widest leading-tight"
                  style={{ color: 'rgba(255,255,255,0.75)' }}
                >
                  IPQC SYSTEM
                </span>
              </div>
            </div>
          </motion.div>

          {/* Separator */}
          <div className="w-px h-10 bg-white/20 mx-2 hidden md:block" />

          {/* App title */}
          <div className="hidden md:block">
            <p className="text-white/50 text-xs">In-Process Quality Control</p>
            <p className="text-white font-semibold text-sm">Pharmaceutical Management System</p>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          {/* Search */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all hidden sm:flex items-center justify-center"
          >
            <Search size={16} />
          </motion.button>

          {/* Notifications */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className="relative p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all flex items-center justify-center"
          >
            <Bell size={16} />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-400 rounded-full animate-pulse" />
          </motion.button>

          {/* Color Palette */}
          <div className="relative">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowColorPicker(!showColorPicker)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all flex items-center gap-1"
            >
              <Palette size={16} />
              <span className="hidden sm:inline text-xs font-medium">{themeConfig.label}</span>
            </motion.button>

            <AnimatePresence>
              {showColorPicker && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.9 }}
                  className="absolute right-0 top-12 z-50 bg-white rounded-2xl p-4 shadow-2xl border border-gray-100 min-w-[200px]"
                >
                  <p className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-widest">Choose Theme</p>
                  <div className="flex gap-2 justify-center mb-3">
                    {themeColors.map(({ key, color }) => (
                      <motion.button
                        key={key}
                        whileHover={{ scale: 1.25 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => { setTheme(key); setShowColorPicker(false); }}
                        className={`color-switcher-btn ${theme === key ? 'active' : ''}`}
                        style={{ background: color }}
                        title={themeConfigs[key].label}
                      />
                    ))}
                  </div>
                  <p className="text-center text-xs text-gray-400">
                    Selected: <span className="font-semibold" style={{ color: themeConfig.primary }}>{themeConfig.label}</span>
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Settings */}
          <motion.button
            whileHover={{ scale: 1.1, rotate: 45 }}
            whileTap={{ scale: 0.95 }}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all hidden sm:flex items-center justify-center"
          >
            <Settings size={16} />
          </motion.button>

          {/* User Profile */}
          <div className="relative">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-all"
            >
              <div className="w-7 h-7 rounded-full bg-white/30 flex items-center justify-center text-sm font-bold">
                A
              </div>
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold leading-tight">Admin User</p>
                <p className="text-xs opacity-60 leading-tight">Supervisor</p>
              </div>
              <ChevronDown size={14} className={`transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
            </motion.button>

            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.9 }}
                  className="absolute right-0 top-12 z-50 bg-white rounded-2xl p-2 shadow-2xl border border-gray-100 min-w-[180px]"
                >
                  <div className="px-3 py-2 border-b border-gray-100 mb-1">
                    <p className="text-sm font-bold text-gray-800">Admin User</p>
                    <p className="text-xs text-gray-500">admin@labiconics.com</p>
                  </div>
                  {[
                    { icon: User, label: 'Profile' },
                    { icon: Settings, label: 'Settings' },
                    { icon: LogOut, label: 'Logout' },
                  ].map(({ icon: Icon, label }) => (
                    <button
                      key={label}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 text-gray-700 text-sm transition-all"
                    >
                      <Icon size={15} />
                      {label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Close overlays on outside click */}
      {(showColorPicker || showUserMenu) && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => { setShowColorPicker(false); setShowUserMenu(false); }}
        />
      )}
    </div>
  );
}
