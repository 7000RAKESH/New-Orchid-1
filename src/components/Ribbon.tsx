'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme, ThemeColor, themeConfigs } from '@/lib/theme-context';
import { Bell, Settings, User, ChevronDown, Palette, LogOut, Search } from 'lucide-react';

const THEMES: { key: ThemeColor; color: string; label: string }[] = [
  { key: 'lavender', color: '#7c6fcd', label: 'Lavender' },
  { key: 'teal',     color: '#14b8a6', label: 'Teal'     },
  { key: 'ocean',    color: '#2563eb', label: 'Blue'      },
  { key: 'dark',     color: '#a78bfa', label: 'Dark'      },
];

export function Ribbon() {
  const { theme, setTheme, themeConfig } = useTheme();
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showUserMenu, setShowUserMenu]     = useState(false);

  return (
    <div
      className="ipqc-ribbon w-full"
      style={{
        background: themeConfig.ribbonGradient,
        height: 80,
        minHeight: 80,
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <div className="flex items-center justify-between w-full px-8">

        {/* ── Left: Logo + title ─────────────────────────── */}
        <div className="flex items-center gap-4">
          {/* Real Lab Iconics logo */}
          <motion.div
            whileHover={{ scale: 1.04 }}
            className="flex-shrink-0"
            style={{ marginLeft: 0 }}
          >
            <Image
              src="/logo.svg"
              alt="Lab Iconics"
              width={10}
              height={10}
              priority
              style={{
                height: 40,
                width: 'auto',
                maxHeight: 40,
                objectFit: 'contain',
                /* White-tint all paths for dark ribbon */
                // filter: 'brightness(0) invert(1)',
                borderRadius:4,
              }}
            />
          </motion.div>

          {/* Separator */}
          <div className="w-px h-10 bg-white/25 hidden md:block" />

          {/* Sub-title */}
          <div className="hidden md:block">
            <p className="text-white/50 text-xs tracking-wide">In-Process Quality Control</p>
            <p className="text-white font-semibold text-sm tracking-wide">
              Pharmaceutical Management System
            </p>
          </div>
        </div>

        {/* ── Right: actions ────────────────────────────── */}
        <div className="flex items-center gap-2">

          {/* Search */}
          <IconBtn title="Search"><Search size={16} /></IconBtn>

          {/* Notifications */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className="relative p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
          >
            <Bell size={16} />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-400 rounded-full animate-pulse" />
          </motion.button>

          {/* Theme switcher */}
          <div className="relative">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => { setShowColorPicker(v => !v); setShowUserMenu(false); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
            >
              <Palette size={15} />
              <span className="hidden sm:inline text-xs font-medium">{themeConfig.label}</span>
            </motion.button>

            <AnimatePresence>
              {showColorPicker && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.92 }}
                  transition={{ duration: 0.18 }}
                  className="absolute right-0 top-12 z-50 rounded-2xl p-4 shadow-2xl min-w-[210px]"
                  style={{
                    background: 'rgba(15,12,35,0.97)',
                    border: '1px solid rgba(167,139,250,0.3)',
                    backdropFilter: 'blur(20px)',
                  }}
                >
                  <p className="text-xs font-bold text-white/40 mb-3 uppercase tracking-widest">
                    Choose Theme
                  </p>
                  <div className="space-y-1.5">
                    {THEMES.map(({ key, color, label }) => (
                      <motion.button
                        key={key}
                        whileHover={{ x: 4 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => { setTheme(key); setShowColorPicker(false); }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all"
                        style={{
                          background: theme === key
                            ? `${color}25`
                            : 'transparent',
                          border: theme === key
                            ? `1px solid ${color}60`
                            : '1px solid transparent',
                        }}
                      >
                        <div
                          className="w-5 h-5 rounded-full flex-shrink-0"
                          style={{
                            background: color,
                            boxShadow: theme === key ? `0 0 10px ${color}` : 'none',
                          }}
                        />
                        <span
                          className="text-sm font-medium"
                          style={{ color: theme === key ? color : 'rgba(255,255,255,0.7)' }}
                        >
                          {label}
                        </span>
                        {theme === key && (
                          <span className="ml-auto text-xs" style={{ color }}>✓</span>
                        )}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Settings */}
          <IconBtn title="Settings">
            <Settings size={16} />
          </IconBtn>

          {/* User profile */}
          <div className="relative">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => { setShowUserMenu(v => !v); setShowColorPicker(false); }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-all"
            >
              <div className="w-7 h-7 rounded-full bg-white/30 flex items-center justify-center text-sm font-bold">
                A
              </div>
              <div className="hidden md:block text-left">
                <p className="text-xs font-semibold leading-tight">Admin User</p>
                <p className="text-xs opacity-60 leading-tight">Supervisor</p>
              </div>
              <ChevronDown
                size={13}
                className={`transition-transform duration-200 ${showUserMenu ? 'rotate-180' : ''}`}
              />
            </motion.button>

            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.92 }}
                  transition={{ duration: 0.18 }}
                  className="absolute right-0 top-12 z-50 rounded-2xl p-2 shadow-2xl min-w-[190px]"
                  style={{
                    background: 'rgba(15,12,35,0.97)',
                    border: '1px solid rgba(167,139,250,0.25)',
                    backdropFilter: 'blur(20px)',
                  }}
                >
                  <div className="px-3 py-2 border-b border-white/10 mb-1">
                    <p className="text-sm font-bold text-white">Admin User</p>
                    <p className="text-xs text-white/40">admin@labiconics.com</p>
                  </div>
                  {[
                    { icon: User, label: 'Profile' },
                    { icon: Settings, label: 'Settings' },
                    { icon: LogOut, label: 'Logout' },
                  ].map(({ icon: Icon, label }) => (
                    <button
                      key={label}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 text-sm transition-all"
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Outside-click dismissal */}
      {(showColorPicker || showUserMenu) && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => { setShowColorPicker(false); setShowUserMenu(false); }}
        />
      )}
    </div>
  );
}

/* ── Shared small icon button ─── */
function IconBtn({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <motion.button
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      title={title}
      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all hidden sm:flex items-center justify-center"
    >
      {children}
    </motion.button>
  );
}
