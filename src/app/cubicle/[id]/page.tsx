'use client';

import { motion } from 'framer-motion';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Wrench, Users, Monitor, Activity, Settings, BarChart2, ClipboardList } from 'lucide-react';

export default function CubicleDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  return (
    <div className="min-h-screen" style={{ background: 'radial-gradient(ellipse at top, #1e1845 0%, #0d0b1e 60%, #0a0818 100%)' }}>
      {/* Header */}
      <div
        className="border-b px-6 py-4 flex items-center gap-4"
        style={{
          background: 'rgba(15,12,35,0.95)',
          borderColor: 'rgba(124,111,205,0.3)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <motion.button
          whileHover={{ scale: 1.05, x: -4 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => router.back()}
          className="flex items-center gap-2 text-purple-400 hover:text-purple-300 transition-colors text-sm font-medium"
        >
          <ArrowLeft size={18} />
          Back to Platform
        </motion.button>

        <div className="h-6 w-px bg-purple-800/50" />

        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-purple-400 animate-pulse" />
          <span className="text-white font-bold text-lg">Cubicle {id?.replace('c', '')} — Detail View</span>
          <span
            className="text-xs px-3 py-1 rounded-full font-semibold"
            style={{ background: 'rgba(124,111,205,0.2)', color: '#a89de0', border: '1px solid rgba(124,111,205,0.4)' }}
          >
            ID: {id}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-8">
        {/* Future feature placeholder */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
          className="max-w-4xl mx-auto"
        >
          {/* Placeholder banner */}
          <div
            className="rounded-2xl p-8 mb-8 text-center"
            style={{
              background: 'linear-gradient(135deg, rgba(124,111,205,0.15) 0%, rgba(75,141,184,0.1) 100%)',
              border: '1px dashed rgba(124,111,205,0.4)',
            }}
          >
            <div className="text-6xl mb-4">🏗️</div>
            <h2 className="text-white font-bold text-2xl mb-2">Cubicle Detail Page</h2>
            <p className="text-purple-300 text-sm mb-1">This page is reserved for future features.</p>
            <p className="text-white/40 text-xs">
              Page identifier: <code className="text-purple-400">cubicle/{id}</code>
            </p>
          </div>

          {/* Feature cards grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { icon: Activity, label: 'Live Activities', desc: 'Real-time monitoring', color: '#7c6fcd' },
              { icon: Wrench, label: 'Instruments', desc: 'Equipment tracking', color: '#2563eb' },
              { icon: Users, label: 'Personnel', desc: 'Staff assignment', color: '#059669' },
              { icon: Monitor, label: 'Equipment', desc: 'Device management', color: '#d97706' },
              { icon: BarChart2, label: 'Analytics', desc: 'Usage statistics', color: '#7c3aed' },
              { icon: ClipboardList, label: 'Reports', desc: 'Batch reports', color: '#0891b2' },
            ].map(({ icon: Icon, label, desc, color }) => (
              <motion.div
                key={label}
                whileHover={{ y: -4, scale: 1.02 }}
                className="rounded-2xl p-5 cursor-pointer"
                style={{
                  background: `linear-gradient(135deg, ${color}15 0%, ${color}08 100%)`,
                  border: `1px solid ${color}30`,
                }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                  style={{ background: `${color}20` }}
                >
                  <Icon size={20} style={{ color }} />
                </div>
                <p className="text-white font-semibold text-sm">{label}</p>
                <p className="text-white/40 text-xs mt-1">{desc}</p>
                <div
                  className="mt-3 text-xs font-medium px-2 py-1 rounded-lg inline-block"
                  style={{ background: `${color}15`, color: `${color}` }}
                >
                  Coming soon
                </div>
              </motion.div>
            ))}
          </div>

          {/* Back button */}
          <div className="text-center mt-8">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => router.back()}
              className="px-8 py-3 rounded-2xl text-white font-semibold text-sm"
              style={{
                background: 'linear-gradient(135deg, #7c6fcd 0%, #4b8db8 100%)',
                boxShadow: '0 8px 25px rgba(124,111,205,0.4)',
              }}
            >
              ← Return to 3D Platform
            </motion.button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
