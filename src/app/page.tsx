'use client';

import dynamic from 'next/dynamic';
import { Ribbon } from '@/components/Ribbon';
import { NavigationMenu } from '@/components/NavigationMenu';
import { motion } from 'framer-motion';

// Dynamically import 3D Platform (client-only, no SSR)
const Platform3D = dynamic(
  () => import('@/components/Platform3D').then((m) => m.Platform3D),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex items-center justify-center"
        style={{
          height: 'calc(100vh - 140px)',
          background: 'radial-gradient(ellipse at center, #1e1845 0%, #0d0b1e 70%, #0a0818 100%)',
        }}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="w-12 h-12 rounded-full border-4 border-purple-600/30 border-t-purple-400"
        />
        <span className="ml-4 text-purple-300 text-sm font-medium">Loading 3D Platform...</span>
      </div>
    ),
  }
);

export default function HomePage() {
  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gray-950">
      {/* RIBBON */}
      <Ribbon />

      {/* NAVIGATION */}
      <NavigationMenu />

      {/* 3D PLATFORM */}
      <div className="flex-1 overflow-hidden page-enter">
        <Platform3D />
      </div>
    </div>
  );
}
