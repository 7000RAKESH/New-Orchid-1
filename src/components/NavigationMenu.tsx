'use client';

import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/lib/theme-context';
import {
  Shield, Database, Package, Archive,
  Wrench, Sparkles, Factory,
  ChevronRight, Building2, UserCheck, Ruler,
  LayoutGrid, FileText, Sliders, FlaskConical,
  Layers, GitBranch, Activity, Hash, Users, Calendar,
  TestTube, Pill, DropletIcon, Beaker,
  Thermometer, MapPin, DoorOpen, Building,
  HardDrive, Microscope, Tag, Menu, X
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type SubSubMenuItem = {
  label: string;
  icon: React.ReactNode;
  path: string;
};

type SubMenuItem = {
  label: string;
  icon: React.ReactNode;
  path: string;
  subItems?: SubSubMenuItem[];
};

type MenuItem = {
  id: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  glowColor: string;
  emoji: string;
  subItems: SubMenuItem[];
};

const menuData: MenuItem[] = [
  {
    id: 'administration',
    label: 'Administration',
    icon: <Shield size={22} />,
    color: '#7c6fcd',
    glowColor: 'rgba(124,111,205,0.5)',
    emoji: '⚙️',
    subItems: [
      { label: 'Site', icon: <Building2 size={15} />, path: '/administration/site' },
      { label: 'Identity Access', icon: <UserCheck size={15} />, path: '/administration/identity-access' },
      { label: 'Unit of Measurements', icon: <Ruler size={15} />, path: '/administration/unit-measurements' },
    ],
  },
  {
    id: 'master-data',
    label: 'Master Data',
    icon: <Database size={22} />,
    color: '#4b8db8',
    glowColor: 'rgba(75,141,184,0.5)',
    emoji: '📊',
    subItems: [
      { label: 'Cubicle Registration', icon: <LayoutGrid size={15} />, path: '/master-data/cubicle-registration' },
      { label: 'Template Creation', icon: <FileText size={15} />, path: '/master-data/template-creation' },
      { label: 'Parameters', icon: <Sliders size={15} />, path: '/master-data/parameters' },
      {
        label: 'Product',
        icon: <Package size={15} />,
        path: '/master-data/product',
        subItems: [
          { label: 'Tablet', icon: <Pill size={13} />, path: '/master-data/product/tablet' },
          { label: 'Capsule', icon: <FlaskConical size={13} />, path: '/master-data/product/capsule' },
          { label: 'Dosa Dry Syrup', icon: <DropletIcon size={13} />, path: '/master-data/product/dosa-dry-syrup' },
        ],
      },
      {
        label: 'Storage',
        icon: <Archive size={15} />,
        path: '/master-data/storage',
        subItems: [
          { label: 'Storage Condition', icon: <Thermometer size={13} />, path: '/master-data/storage/condition' },
          { label: 'Storage Location', icon: <MapPin size={13} />, path: '/master-data/storage/location' },
          { label: 'Room', icon: <DoorOpen size={13} />, path: '/master-data/storage/room' },
          { label: 'Department', icon: <Building size={13} />, path: '/master-data/storage/department' },
          { label: 'Storage Device', icon: <HardDrive size={13} />, path: '/master-data/storage/device' },
        ],
      },
    ],
  },
  {
    id: 'batch-management',
    label: 'Batch Management',
    icon: <Package size={22} />,
    color: '#059669',
    glowColor: 'rgba(5,150,105,0.5)',
    emoji: '📦',
    subItems: [
      { label: 'Batch Registration', icon: <Layers size={15} />, path: '/batch/registration' },
      { label: 'Batch Phase', icon: <GitBranch size={15} />, path: '/batch/phase' },
      { label: 'Batch Status', icon: <Activity size={15} />, path: '/batch/status' },
      { label: 'Batch Quantity', icon: <Hash size={15} />, path: '/batch/quantity' },
      { label: 'Batch Assignment', icon: <Users size={15} />, path: '/batch/assignment' },
      { label: 'Manufacturing Date', icon: <Calendar size={15} />, path: '/batch/manufacturing-date' },
    ],
  },
  {
    id: 'storage',
    label: 'Storage',
    icon: <Archive size={22} />,
    color: '#d97706',
    glowColor: 'rgba(217,119,6,0.5)',
    emoji: '🗄️',
    subItems: [
      { label: 'Storage Condition', icon: <Thermometer size={15} />, path: '/storage/condition' },
      { label: 'Storage Location', icon: <MapPin size={15} />, path: '/storage/location' },
      { label: 'Room', icon: <DoorOpen size={15} />, path: '/storage/room' },
      { label: 'Department', icon: <Building size={15} />, path: '/storage/department' },
      { label: 'Storage Device', icon: <HardDrive size={15} />, path: '/storage/device' },
    ],
  },
  {
    id: 'instrument-management',
    label: 'Instrument Mgmt',
    icon: <Microscope size={22} />,
    color: '#7c3aed',
    glowColor: 'rgba(124,58,237,0.5)',
    emoji: '🔬',
    subItems: [
      { label: 'Instrument Name', icon: <Tag size={15} />, path: '/instrument/name' },
    ],
  },
  {
    id: 'cleaning-management',
    label: 'Cleaning Mgmt',
    icon: <Sparkles size={22} />,
    color: '#e11d48',
    glowColor: 'rgba(225,29,72,0.5)',
    emoji: '✨',
    subItems: [
      { label: 'Batch Release Date', icon: <Calendar size={15} />, path: '/cleaning/batch-release-date' },
    ],
  },
  {
    id: 'production-plant',
    label: 'Production Plant',
    icon: <Factory size={22} />,
    color: '#0891b2',
    glowColor: 'rgba(8,145,178,0.5)',
    emoji: '🏭',
    subItems: [
      { label: 'Plant Overview', icon: <Factory size={15} />, path: '/production/overview' },
      { label: 'Production Lines', icon: <Activity size={15} />, path: '/production/lines' },
    ],
  },
];

function RippleButton({ children, onClick, className, style }: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.cssText = `left:${x}px;top:${y}px;width:20px;height:20px;margin-left:-10px;margin-top:-10px`;
    ref.current.appendChild(ripple);
    setTimeout(() => ripple.remove(), 700);
    onClick?.();
  }, [onClick]);

  return (
    <div ref={ref} className={`ripple-container ${className || ''}`} style={style} onClick={handleClick}>
      {children}
    </div>
  );
}

type DropdownProps = {
  item: MenuItem;
  onClose: () => void;
};

function MenuDropdown({ item, onClose }: DropdownProps) {
  const [activeSubMenu, setActiveSubMenu] = useState<string | null>(null);
  const router = useRouter();

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.95 }}
      transition={{ duration: 0.2, ease: [0.34, 1.56, 0.64, 1] }}
      className="ipqc-dropdown absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 min-w-[220px]"
      style={{ borderColor: `${item.color}40` }}
    >
      <div className="p-2">
        <div
          className="text-xs font-bold px-3 py-1.5 mb-1 rounded-lg"
          style={{ color: item.color, background: `${item.color}12` }}
        >
          {item.label}
        </div>
        {item.subItems.map((sub) => (
          <div
            key={sub.label}
            className="relative"
            onMouseEnter={() => sub.subItems ? setActiveSubMenu(sub.label) : null}
            onMouseLeave={() => setActiveSubMenu(null)}
          >
            <button
              className="dropdown-item w-full flex items-center justify-between px-3 py-2 text-sm text-gray-700 hover:text-gray-900 group"
              onClick={() => {
                if (!sub.subItems) {
                  router.push(sub.path);
                  onClose();
                }
              }}
            >
              <span className="flex items-center gap-2.5">
                <span style={{ color: item.color }}>{sub.icon}</span>
                {sub.label}
              </span>
              {sub.subItems && (
                <ChevronRight size={13} className="text-gray-400 group-hover:text-gray-600" />
              )}
            </button>

            {/* Sub-sub menu */}
            <AnimatePresence>
              {sub.subItems && activeSubMenu === sub.label && (
                <motion.div
                  initial={{ opacity: 0, x: -8, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -8, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-full top-0 ml-1 ipqc-dropdown min-w-[180px]"
                  style={{ borderColor: `${item.color}40` }}
                >
                  <div className="p-2">
                    <div
                      className="text-xs font-bold px-3 py-1 mb-1 rounded-lg"
                      style={{ color: item.color, background: `${item.color}12` }}
                    >
                      {sub.label}
                    </div>
                    {sub.subItems.map((subsub) => (
                      <button
                        key={subsub.label}
                        className="dropdown-item w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:text-gray-900"
                        onClick={() => {
                          router.push(subsub.path);
                          onClose();
                        }}
                      >
                        <span style={{ color: item.color }}>{subsub.icon}</span>
                        {subsub.label}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export function NavigationMenu() {
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { themeConfig } = useTheme();

  const handleMenuToggle = (id: string) => {
    setActiveMenu(prev => prev === id ? null : id);
  };

  return (
    <>
      {/* Desktop Nav */}
      <div
        className="ipqc-nav-bar hidden lg:block w-full"
        style={{ background: `linear-gradient(to right, ${themeConfig.accent}, white, ${themeConfig.accent})` }}
      >
        <div className="flex items-center justify-center gap-1 px-4 py-1">
          {menuData.map((item) => (
            <div key={item.id} className="relative">
              <RippleButton
                className="menu-card rounded-xl px-3 py-2 flex flex-col items-center gap-1 min-w-[100px] text-center select-none"
                style={{
                  background: activeMenu === item.id
                    ? `linear-gradient(135deg, ${item.color}22 0%, ${item.color}11 100%)`
                    : 'white',
                  border: `1.5px solid ${activeMenu === item.id ? item.color : 'rgba(124,111,205,0.15)'}`,
                }}
                onClick={() => handleMenuToggle(item.id)}
              >
                <motion.div
                  animate={{
                    color: activeMenu === item.id ? item.color : '#6b7280',
                    filter: activeMenu === item.id ? `drop-shadow(0 0 8px ${item.glowColor})` : 'none',
                  }}
                  transition={{ duration: 0.2 }}
                >
                  {item.icon}
                </motion.div>
                <span
                  className="text-xs font-semibold leading-tight whitespace-nowrap"
                  style={{ color: activeMenu === item.id ? item.color : '#374151' }}
                >
                  {item.label}
                </span>
              </RippleButton>

              <AnimatePresence>
                {activeMenu === item.id && (
                  <MenuDropdown
                    item={item}
                    onClose={() => setActiveMenu(null)}
                  />
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* Close overlay */}
        {activeMenu && (
          <div
            className="fixed inset-0 z-40"
            onClick={() => setActiveMenu(null)}
          />
        )}
      </div>

      {/* Mobile Nav Toggle */}
      <div
        className="lg:hidden flex items-center justify-between px-4 py-2 border-b"
        style={{ background: themeConfig.accent, borderColor: `${themeConfig.primary}30` }}
      >
        <span className="text-sm font-semibold" style={{ color: themeConfig.primary }}>
          Navigation Menu
        </span>
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-xl"
          style={{ background: `${themeConfig.primary}15` }}
        >
          {mobileOpen ? <X size={20} style={{ color: themeConfig.primary }} /> : <Menu size={20} style={{ color: themeConfig.primary }} />}
        </motion.button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="lg:hidden overflow-hidden border-b"
            style={{ background: 'white', borderColor: `${themeConfig.primary}20` }}
          >
            <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {menuData.map((item) => (
                <div key={item.id} className="relative">
                  <RippleButton
                    className="menu-card rounded-xl p-3 flex items-center gap-2 w-full"
                    style={{
                      background: activeMenu === item.id
                        ? `${item.color}18`
                        : 'white',
                      border: `1.5px solid ${activeMenu === item.id ? item.color : 'rgba(124,111,205,0.15)'}`,
                    }}
                    onClick={() => handleMenuToggle(item.id)}
                  >
                    <span style={{ color: item.color }}>{item.icon}</span>
                    <span className="text-xs font-semibold" style={{ color: '#374151' }}>
                      {item.label}
                    </span>
                  </RippleButton>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
