'use client';

/**
 * 3D PLATFORM - IPQC Cubicle Management
 * Uses Three.js via @react-three/fiber for the 3D floor and cubicles
 */

import React, {
  useState, useRef, useCallback, useEffect, Suspense
} from 'react';
import { Canvas, useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import {
  OrbitControls, Grid, Environment, PerspectiveCamera,
  Text, RoundedBox, Float, Sparkles as DreiSparkles
} from '@react-three/drei';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Grip, Info, X, ChevronRight,
  User, Wrench, Monitor, Activity,
  Maximize2, Minimize2, RotateCcw, Eye, EyeOff
} from 'lucide-react';
import { useRouter } from 'next/navigation';

// ─── Types ────────────────────────────────────────────────────────────────────

export type CubicleStatus = 'available' | 'in-use' | 'not-available';

export interface CubicleData {
  id: string;
  name: string;
  instruments: string[];
  equipment: string[];
  employees: string[];
  status: CubicleStatus;
  color: string;
}

interface PlacedCubicle extends CubicleData {
  position: [number, number, number];
  scale: [number, number, number];
}

// ─── Initial Data ─────────────────────────────────────────────────────────────

const INITIAL_CUBICLES: CubicleData[] = [
  {
    id: 'c1', name: 'Cubicle 1',
    instruments: ['HPLC Analyzer', 'pH Meter'],
    equipment: ['Mixing Unit A', 'Centrifuge'],
    employees: ['Dr. Ravi Kumar', 'Priya Sharma'],
    status: 'available', color: '#7c6fcd',
  },
  {
    id: 'c2', name: 'Cubicle 2',
    instruments: ['UV Spectrophotometer', 'Dissolution Tester'],
    equipment: ['Tablet Press', 'Granulator'],
    employees: ['Amit Patel', 'Sunita Rao'],
    status: 'in-use', color: '#059669',
  },
  {
    id: 'c3', name: 'Cubicle 3',
    instruments: ['Karl Fischer Titrator', 'Autoclave'],
    equipment: ['Blender', 'Sifter'],
    employees: ['Neha Joshi', 'Vijay Singh'],
    status: 'available', color: '#2563eb',
  },
  {
    id: 'c4', name: 'Cubicle 4',
    instruments: ['Particle Size Analyzer', 'Viscometer'],
    equipment: ['Capsule Filler', 'Coating Pan'],
    employees: ['Kavita Nair', 'Rahul Mehta'],
    status: 'not-available', color: '#d97706',
  },
  {
    id: 'c5', name: 'Cubicle 5',
    instruments: ['Moisture Analyzer', 'Hardness Tester'],
    equipment: ['Compression Machine', 'Dehumidifier'],
    employees: ['Asha Verma', 'Deepak Gupta'],
    status: 'in-use', color: '#7c3aed',
  },
  {
    id: 'c6', name: 'Cubicle 6',
    instruments: ['Friability Tester', 'Disintegration Tester'],
    equipment: ['Vacuum Dryer', 'Spray Dryer'],
    employees: ['Pooja Reddy', 'Mohan Das'],
    status: 'available', color: '#0891b2',
  },
];

const STATUS_COLORS: Record<CubicleStatus, string> = {
  available: '#22c55e',
  'in-use': '#f97316',
  'not-available': '#ef4444',
};
const STATUS_LABELS: Record<CubicleStatus, string> = {
  available: 'Available',
  'in-use': 'In Use',
  'not-available': 'Not Available',
};

// ─── 3D Floor Grid ─────────────────────────────────────────────────────────────

function Floor() {
  return (
    <group>
      {/* Main floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.02, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial
          color="#1a1530"
          roughness={0.8}
          metalness={0.2}
        />
      </mesh>
      {/* Floor grid overlay */}
      <Grid
        position={[0, 0, 0]}
        args={[30, 30]}
        cellSize={1}
        cellThickness={0.3}
        cellColor="#3d2f8a"
        sectionSize={5}
        sectionThickness={0.8}
        sectionColor="#5a4fb0"
        fadeDistance={20}
        fadeStrength={1.5}
        followCamera={false}
      />
      {/* Ambient glow circle under platform */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[8, 64]} />
        <meshStandardMaterial
          color="#7c6fcd"
          emissive="#3b3490"
          emissiveIntensity={0.3}
          transparent
          opacity={0.15}
        />
      </mesh>
    </group>
  );
}

// ─── 3D Instrument inside cubicle ─────────────────────────────────────────────

function InstrumentModel({ position, color }: { position: [number, number, number]; color: string }) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.5;
    }
  });

  return (
    <group position={position}>
      {/* Base */}
      <mesh receiveShadow castShadow>
        <boxGeometry args={[0.3, 0.05, 0.3]} />
        <meshStandardMaterial color="#1a1530" roughness={0.5} metalness={0.8} />
      </mesh>
      {/* Main body */}
      <mesh ref={meshRef} position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.2, 0.3, 0.2]} />
        <meshStandardMaterial color={color} roughness={0.3} metalness={0.7} emissive={color} emissiveIntensity={0.3} />
      </mesh>
      {/* Screen */}
      <mesh position={[0, 0.22, 0.11]} castShadow>
        <boxGeometry args={[0.12, 0.08, 0.01]} />
        <meshStandardMaterial color="#00ff88" emissive="#00ff88" emissiveIntensity={1} />
      </mesh>
    </group>
  );
}

// ─── 3D Cubicle Room ──────────────────────────────────────────────────────────

function Cubicle3D({
  placed,
  onHover,
  onLeave,
  onClick,
  onDragStart,
}: {
  placed: PlacedCubicle;
  onHover: (id: string, screenPos: { x: number; y: number }) => void;
  onLeave: () => void;
  onClick: (id: string) => void;
  onDragStart: (id: string, event: ThreeEvent<PointerEvent>) => void;
}) {
  const meshRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const { camera, gl } = useThree();

  const statusColor = STATUS_COLORS[placed.status];
  const wallOpacity = 0.55;

  useFrame(() => {
    if (meshRef.current && hovered) {
      meshRef.current.rotation.y += 0.005;
    }
  });

  const handlePointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
    // Project 3D position to screen
    const pos = new THREE.Vector3(...placed.position);
    pos.project(camera);
    const x = (pos.x * 0.5 + 0.5) * gl.domElement.clientWidth;
    const y = (-pos.y * 0.5 + 0.5) * gl.domElement.clientHeight;
    onHover(placed.id, { x, y });
  }, [camera, gl, placed.id, placed.position, onHover]);

  const handlePointerOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
    document.body.style.cursor = 'default';
    onLeave();
  }, [onLeave]);

  const [sx, sy, sz] = placed.scale;

  return (
    <group
      ref={meshRef}
      position={placed.position}
      onClick={(e) => { e.stopPropagation(); onClick(placed.id); }}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onPointerDown={(e) => { e.stopPropagation(); onDragStart(placed.id, e); }}
    >
      {/* Floor of cubicle */}
      <mesh receiveShadow position={[0, 0.02, 0]}>
        <boxGeometry args={[sx * 2, 0.05, sz * 2]} />
        <meshStandardMaterial
          color={placed.color}
          roughness={0.6}
          metalness={0.3}
          emissive={placed.color}
          emissiveIntensity={hovered ? 0.4 : 0.15}
        />
      </mesh>

      {/* Back wall */}
      <mesh castShadow position={[0, sy * 0.5 + 0.025, -sz]}>
        <boxGeometry args={[sx * 2, sy, 0.06]} />
        <meshStandardMaterial
          color={placed.color}
          transparent
          opacity={wallOpacity}
          roughness={0.3}
          metalness={0.5}
          emissive={placed.color}
          emissiveIntensity={hovered ? 0.3 : 0.1}
        />
      </mesh>

      {/* Left wall */}
      <mesh castShadow position={[-sx, sy * 0.5 + 0.025, 0]}>
        <boxGeometry args={[0.06, sy, sz * 2]} />
        <meshStandardMaterial
          color={placed.color}
          transparent
          opacity={wallOpacity}
          roughness={0.3}
          metalness={0.5}
          emissive={placed.color}
          emissiveIntensity={hovered ? 0.3 : 0.1}
        />
      </mesh>

      {/* Right wall */}
      <mesh castShadow position={[sx, sy * 0.5 + 0.025, 0]}>
        <boxGeometry args={[0.06, sy, sz * 2]} />
        <meshStandardMaterial
          color={placed.color}
          transparent
          opacity={wallOpacity * 0.6}
          roughness={0.3}
          metalness={0.5}
        />
      </mesh>

      {/* Ceiling frame */}
      <mesh position={[0, sy + 0.025, 0]}>
        <boxGeometry args={[sx * 2 + 0.1, 0.06, sz * 2 + 0.1]} />
        <meshStandardMaterial
          color={placed.color}
          transparent
          opacity={0.4}
          roughness={0.3}
          metalness={0.7}
          emissive={placed.color}
          emissiveIntensity={hovered ? 0.5 : 0.2}
        />
      </mesh>

      {/* Status indicator light on ceiling */}
      <mesh position={[0, sy + 0.1, 0]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={2}
        />
      </mesh>

      {/* Instrument inside */}
      <InstrumentModel position={[0, 0.05, 0]} color={placed.color} />

      {/* Floating name label */}
      <Text
        position={[0, sy + 0.35, 0]}
        fontSize={0.22}
        color="white"
        anchorX="center"
        anchorY="middle"
        font={undefined}
      >
        {placed.name}
      </Text>

      {/* Glow effect when hovered */}
      {hovered && (
        <mesh position={[0, sy / 2, 0]}>
          <boxGeometry args={[sx * 2.1, sy + 0.1, sz * 2.1]} />
          <meshStandardMaterial
            color={placed.color}
            transparent
            opacity={0.08}
            emissive={placed.color}
            emissiveIntensity={0.5}
          />
        </mesh>
      )}

      {/* Corner pillars */}
      {([[-sx, 0, -sz], [sx, 0, -sz], [-sx, 0, sz], [sx, 0, sz]] as [number, number, number][]).map((pos, i) => (
        <mesh key={i} position={[pos[0], sy / 2, pos[2]]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, sy, 8]} />
          <meshStandardMaterial
            color={placed.color}
            metalness={0.8}
            roughness={0.2}
            emissive={placed.color}
            emissiveIntensity={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

// ─── Scene ────────────────────────────────────────────────────────────────────

function Scene({
  placedCubicles,
  onHover,
  onLeave,
  onCubicleClick,
  onDragStart,
}: {
  placedCubicles: PlacedCubicle[];
  onHover: (id: string, pos: { x: number; y: number }) => void;
  onLeave: () => void;
  onCubicleClick: (id: string) => void;
  onDragStart: (id: string, e: ThreeEvent<PointerEvent>) => void;
}) {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 10, 14]} fov={55} />
      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        minDistance={5}
        maxDistance={25}
        maxPolarAngle={Math.PI / 2.1}
        target={[0, 0, 0]}
      />

      {/* Lighting */}
      <ambientLight intensity={0.5} color="#9080ff" />
      <directionalLight
        position={[10, 15, 10]}
        intensity={1.5}
        color="#ffffff"
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <pointLight position={[0, 8, 0]} intensity={2} color="#7c6fcd" distance={20} />
      <pointLight position={[-5, 3, -5]} intensity={1} color="#4b8db8" distance={15} />
      <pointLight position={[5, 3, 5]} intensity={1} color="#059669" distance={15} />

      {/* Environment */}
      <fog attach="fog" args={['#0a0818', 20, 35]} />

      <Floor />

      {/* Placed cubicles */}
      {placedCubicles.map((c) => (
        <Cubicle3D
          key={c.id}
          placed={c}
          onHover={onHover}
          onLeave={onLeave}
          onClick={onCubicleClick}
          onDragStart={onDragStart}
        />
      ))}

      {/* Platform border glow lines */}
      {Array.from({ length: 4 }).map((_, i) => {
        const angle = (i / 4) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(angle) * 7, 0.01, Math.sin(angle) * 7]} rotation={[0, angle, 0]}>
            <boxGeometry args={[14, 0.03, 0.03]} />
            <meshStandardMaterial color="#7c6fcd" emissive="#7c6fcd" emissiveIntensity={2} />
          </mesh>
        );
      })}
    </>
  );
}

// ─── Cubicle Tooltip ──────────────────────────────────────────────────────────

function CubicleTooltip({
  cubicle,
  screenPos,
  onClose,
}: {
  cubicle: PlacedCubicle | null;
  screenPos: { x: number; y: number } | null;
  onClose: () => void;
}) {
  if (!cubicle || !screenPos) return null;
  const status = cubicle.status;
  const statusColor = STATUS_COLORS[status];

  return (
    <motion.div
      key={cubicle.id}
      initial={{ opacity: 0, scale: 0.85, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.85, y: 10 }}
      transition={{ duration: 0.25, ease: [0.34, 1.56, 0.64, 1] }}
      className="cubicle-tooltip fixed z-50 pointer-events-none p-4 min-w-[240px] max-w-[300px]"
      style={{
        left: Math.min(screenPos.x + 20, window.innerWidth - 320),
        top: Math.min(screenPos.y - 60, window.innerHeight - 280),
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full animate-pulse" style={{ background: statusColor, boxShadow: `0 0 10px ${statusColor}` }} />
          <span className="text-white font-bold text-sm">{cubicle.name}</span>
        </div>
        <span
          className={`status-badge ${status === 'available' ? 'available' : status === 'in-use' ? 'in-use' : 'not-available'}`}
        >
          {STATUS_LABELS[status]}
        </span>
      </div>

      {/* Instruments */}
      <div className="mb-2">
        <div className="flex items-center gap-1 text-xs text-purple-300 font-semibold mb-1">
          <Wrench size={11} /> Instruments
        </div>
        {cubicle.instruments.map((inst) => (
          <div key={inst} className="text-xs text-white/80 pl-3 py-0.5">· {inst}</div>
        ))}
      </div>

      {/* Equipment */}
      <div className="mb-2">
        <div className="flex items-center gap-1 text-xs text-blue-300 font-semibold mb-1">
          <Monitor size={11} /> Equipment
        </div>
        {cubicle.equipment.map((eq) => (
          <div key={eq} className="text-xs text-white/80 pl-3 py-0.5">· {eq}</div>
        ))}
      </div>

      {/* People */}
      <div>
        <div className="flex items-center gap-1 text-xs text-green-300 font-semibold mb-1">
          <User size={11} /> Personnel
        </div>
        {cubicle.employees.map((emp) => (
          <div key={emp} className="text-xs text-white/80 pl-3 py-0.5">· {emp}</div>
        ))}
      </div>

      <div className="mt-3 pt-2 border-t border-white/10 text-xs text-white/40 text-center">
        Click to view full details
      </div>
    </motion.div>
  );
}

// ─── Stack Cubicle Card ───────────────────────────────────────────────────────

function StackCubicleCard({
  cubicle,
  onDragStart,
}: {
  cubicle: CubicleData;
  onDragStart: (id: string, e: React.DragEvent<HTMLDivElement>) => void;
}) {
  const statusColor = STATUS_COLORS[cubicle.status];

  return (
    <motion.div
      draggable
      onDragStart={(e) => onDragStart(cubicle.id, e as unknown as React.DragEvent<HTMLDivElement>)}
      whileHover={{ x: -6, scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      className="cubicle-stack-card p-3 cursor-grab active:cursor-grabbing select-none"
      style={{
        background: `linear-gradient(135deg, ${cubicle.color}cc 0%, ${cubicle.color}88 100%)`,
      }}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-white font-bold text-sm">{cubicle.name}</span>
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: statusColor, boxShadow: `0 0 6px ${statusColor}` }} />
      </div>
      <div className="text-white/70 text-xs space-y-0.5">
        <div className="flex items-center gap-1">
          <Wrench size={10} />
          <span>{cubicle.instruments.length} instruments</span>
        </div>
        <div className="flex items-center gap-1">
          <User size={10} />
          <span>{cubicle.employees.length} employees</span>
        </div>
      </div>
      <div className="flex items-center gap-1 mt-2">
        <Grip size={12} className="text-white/40" />
        <span className="text-white/40 text-xs">Drag to place</span>
      </div>
    </motion.div>
  );
}

// ─── Activity Panel (Left Side) ───────────────────────────────────────────────

function ActivityPanel({ cubicle, onClose }: { cubicle: CubicleData | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {cubicle && (
        <motion.div
          initial={{ x: -320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -320, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="absolute left-0 top-0 bottom-0 w-72 z-30 overflow-y-auto"
          style={{
            background: 'linear-gradient(160deg, rgba(15,12,35,0.97) 0%, rgba(26,21,48,0.97) 100%)',
            borderRight: '1px solid rgba(124,111,205,0.3)',
            backdropFilter: 'blur(20px)',
          }}
        >
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full animate-pulse"
                  style={{
                    background: STATUS_COLORS[cubicle.status],
                    boxShadow: `0 0 10px ${STATUS_COLORS[cubicle.status]}`,
                  }}
                />
                <span className="text-white font-bold">{cubicle.name}</span>
              </div>
              <button onClick={onClose} className="text-white/50 hover:text-white transition-colors">
                <X size={18} />
              </button>
            </div>

            <div
              className="text-xs font-semibold px-2 py-1 rounded-lg mb-4 inline-block"
              style={{
                background: `${STATUS_COLORS[cubicle.status]}20`,
                color: STATUS_COLORS[cubicle.status],
                border: `1px solid ${STATUS_COLORS[cubicle.status]}40`,
              }}
            >
              {STATUS_LABELS[cubicle.status]}
            </div>

            {/* Activities */}
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 text-purple-400 text-xs font-bold mb-2 uppercase tracking-wider">
                  <Activity size={12} /> Live Activities
                </div>
                <div className="space-y-2">
                  {[
                    { time: '09:30', event: 'HPLC Analysis Started', type: 'info' },
                    { time: '10:15', event: 'Sample A3 loaded', type: 'success' },
                    { time: '11:00', event: 'Calibration pending', type: 'warning' },
                    { time: '11:45', event: 'Batch #2034 assigned', type: 'info' },
                  ].map((act, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <span className="text-white/40 whitespace-nowrap">{act.time}</span>
                      <span
                        className={
                          act.type === 'info'
                            ? 'text-blue-300'
                            : act.type === 'success'
                            ? 'text-green-300'
                            : 'text-orange-300'
                        }
                      >
                        {act.event}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 text-blue-400 text-xs font-bold mb-2 uppercase tracking-wider">
                  <Wrench size={12} /> Instruments
                </div>
                {cubicle.instruments.map((inst) => (
                  <div key={inst} className="text-white/70 text-xs py-1 pl-2 border-l border-purple-700/50">
                    {inst}
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center gap-2 text-green-400 text-xs font-bold mb-2 uppercase tracking-wider">
                  <User size={12} /> Personnel
                </div>
                {cubicle.employees.map((emp) => (
                  <div key={emp} className="flex items-center gap-2 text-xs text-white/70 py-1">
                    <div className="w-5 h-5 rounded-full bg-gradient-to-br from-purple-400 to-blue-400 flex items-center justify-center text-white text-xs font-bold">
                      {emp[0]}
                    </div>
                    {emp}
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center gap-2 text-orange-400 text-xs font-bold mb-2 uppercase tracking-wider">
                  <Monitor size={12} /> Equipment
                </div>
                {cubicle.equipment.map((eq) => (
                  <div key={eq} className="text-white/70 text-xs py-1 pl-2 border-l border-orange-700/50">
                    {eq}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── Remove Confirmation Dialog ────────────────────────────────────────────────

function RemoveDialog({
  cubicle,
  onConfirm,
  onDismiss,
}: {
  cubicle: PlacedCubicle | null;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  return (
    <AnimatePresence>
      {cubicle && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={onDismiss}
        >
          <motion.div
            initial={{ scale: 0.8, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="bg-gray-900 border border-purple-700/50 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-white font-bold text-lg mb-2">Remove {cubicle.name}?</h3>
            <p className="text-white/60 text-sm mb-5">
              Do you want to keep it on the floor or remove it from the platform?
            </p>
            <div className="flex gap-3">
              <button
                onClick={onDismiss}
                className="flex-1 py-2 rounded-xl text-sm font-semibold text-white/70 border border-white/20 hover:bg-white/10 transition-all"
              >
                Keep on Floor
              </button>
              <button
                onClick={onConfirm}
                className="flex-1 py-2 rounded-xl text-sm font-semibold text-white bg-red-500/80 hover:bg-red-500 transition-all"
              >
                Remove
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── Main 3D Platform Component ───────────────────────────────────────────────

export function Platform3D() {
  const router = useRouter();
  const [stackCubicles, setStackCubicles] = useState<CubicleData[]>(INITIAL_CUBICLES);
  const [placedCubicles, setPlacedCubicles] = useState<PlacedCubicle[]>([]);
  const [hoveredCubicle, setHoveredCubicle] = useState<PlacedCubicle | null>(null);
  const [hoverScreenPos, setHoverScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [activityCubicle, setActivityCubicle] = useState<CubicleData | null>(null);
  const [removeCandidate, setRemoveCandidate] = useState<PlacedCubicle | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [showUI, setShowUI] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(7);

  // Handle drag from stack
  const handleStackDragStart = useCallback((id: string, e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData('cubicleId', id);
    setDraggingId(id);
  }, []);

  const handleCanvasDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('cubicleId');
    if (!id) return;

    const cubicle = stackCubicles.find((c) => c.id === id);
    if (!cubicle) return;

    // Calculate drop position on 3D floor
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const relZ = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    // Map to floor coordinates (spread out)
    const placed: PlacedCubicle = {
      ...cubicle,
      position: [relX * 5, 0, relZ * 4],
      scale: [1, 1, 1],
    };

    setStackCubicles((prev) => prev.filter((c) => c.id !== id));
    setPlacedCubicles((prev) => [...prev, placed]);
    setDraggingId(null);
  }, [stackCubicles]);

  const handleCanvasDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  // Click on floor cubicle → navigate
  const handleCubicleClick = useCallback((id: string) => {
    router.push(`/cubicle/${id}`);
  }, [router]);

  // Hover
  const handleHover = useCallback((id: string, screenPos: { x: number; y: number }) => {
    const c = placedCubicles.find((p) => p.id === id);
    if (c) {
      setHoveredCubicle(c);
      setHoverScreenPos(screenPos);
    }
  }, [placedCubicles]);

  const handleLeave = useCallback(() => {
    setHoveredCubicle(null);
    setHoverScreenPos(null);
  }, []);

  // Drag from floor back to activity view
  const handleFloor3DDragStart = useCallback((id: string, e: ThreeEvent<PointerEvent>) => {
    const c = placedCubicles.find((p) => p.id === id);
    if (c) {
      setActivityCubicle(c);
    }
  }, [placedCubicles]);

  // Add cubicle
  const handleAddCubicle = useCallback(() => {
    const id = `c${nextIdRef.current++}`;
    const colors = ['#7c6fcd', '#059669', '#2563eb', '#d97706', '#7c3aed', '#0891b2', '#e11d48', '#14b8a6'];
    const newCubicle: CubicleData = {
      id,
      name: `Cubicle ${nextIdRef.current - 1}`,
      instruments: ['Instrument A'],
      equipment: ['Equipment A'],
      employees: ['Employee A'],
      status: 'available',
      color: colors[Math.floor(Math.random() * colors.length)],
    };
    setStackCubicles((prev) => [...prev, newCubicle]);
  }, []);

  // Remove cubicle
  const handleRemovePlaced = useCallback((cubicle: PlacedCubicle) => {
    setRemoveCandidate(cubicle);
  }, []);

  const confirmRemove = useCallback(() => {
    if (!removeCandidate) return;
    setPlacedCubicles((prev) => prev.filter((c) => c.id !== removeCandidate.id));
    setStackCubicles((prev) => [...prev, removeCandidate]);
    setRemoveCandidate(null);
  }, [removeCandidate]);

  const statusCounts = {
    all: placedCubicles.length,
    available: placedCubicles.filter((c) => c.status === 'available').length,
    'in-use': placedCubicles.filter((c) => c.status === 'in-use').length,
    'not-available': placedCubicles.filter((c) => c.status === 'not-available').length,
  };

  return (
    <div
      className={`relative w-full ${fullscreen ? 'fixed inset-0 z-40' : 'h-[calc(100vh-140px)] min-h-[500px]'}`}
      style={{ background: 'radial-gradient(ellipse at center, #1e1845 0%, #0d0b1e 70%, #0a0818 100%)' }}
    >
      {/* Activity Panel */}
      <ActivityPanel cubicle={activityCubicle} onClose={() => setActivityCubicle(null)} />

      {/* 3D Canvas */}
      <div
        ref={canvasRef}
        className="absolute inset-0"
        onDrop={handleCanvasDrop}
        onDragOver={handleCanvasDragOver}
      >
        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.setClearColor(new THREE.Color('#0a0818'));
            gl.shadowMap.enabled = true;
            gl.shadowMap.type = THREE.PCFShadowMap;
          }}
        >
          <Suspense fallback={null}>
            <Scene
              placedCubicles={placedCubicles}
              onHover={handleHover}
              onLeave={handleLeave}
              onCubicleClick={handleCubicleClick}
              onDragStart={handleFloor3DDragStart}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Hover Tooltip */}
      <AnimatePresence>
        {hoveredCubicle && hoverScreenPos && (
          <CubicleTooltip
            cubicle={hoveredCubicle}
            screenPos={hoverScreenPos}
            onClose={handleLeave}
          />
        )}
      </AnimatePresence>

      {/* Right Stack Panel */}
      <AnimatePresence>
        {showUI && (
          <motion.div
            initial={{ x: 300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 300, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="absolute right-0 top-0 bottom-0 w-64 z-20 flex flex-col"
            style={{
              background: 'linear-gradient(160deg, rgba(15,12,35,0.97) 0%, rgba(26,21,48,0.97) 100%)',
              borderLeft: '1px solid rgba(124,111,205,0.3)',
              backdropFilter: 'blur(20px)',
            }}
          >
            {/* Stack header */}
            <div className="p-4 border-b border-purple-800/40">
              <div className="flex items-center justify-between mb-3">
                <span className="text-white font-bold text-sm">Cubicle Stack</span>
                <span className="text-purple-400 text-xs">{stackCubicles.length} ready</span>
              </div>

              {/* Status summary */}
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {(['all', 'available', 'in-use', 'not-available'] as const).map((key) => (
                  <div
                    key={key}
                    className="flex items-center gap-1.5 bg-white/5 rounded-lg px-2 py-1.5"
                  >
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{
                        background:
                          key === 'all'
                            ? '#7c6fcd'
                            : STATUS_COLORS[key as CubicleStatus],
                        boxShadow: `0 0 6px ${
                          key === 'all'
                            ? '#7c6fcd'
                            : STATUS_COLORS[key as CubicleStatus]
                        }`,
                      }}
                    />
                    <span className="text-white/70 capitalize text-xs">
                      {key === 'all' ? 'On Floor' : key}
                    </span>
                    <span className="text-white font-bold ml-auto">
                      {statusCounts[key === 'all' ? 'all' : key as CubicleStatus]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Cubicle list */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {stackCubicles.length === 0 ? (
                <div className="text-center text-white/30 text-xs py-8">
                  All cubicles placed on floor
                </div>
              ) : (
                stackCubicles.map((c) => (
                  <StackCubicleCard
                    key={c.id}
                    cubicle={c}
                    onDragStart={handleStackDragStart}
                  />
                ))
              )}
            </div>

            {/* Placed cubicles management */}
            {placedCubicles.length > 0 && (
              <div className="p-3 border-t border-purple-800/40">
                <div className="text-white/50 text-xs font-bold mb-2 uppercase tracking-wider">
                  On Floor ({placedCubicles.length})
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {placedCubicles.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between bg-white/5 rounded-lg px-2 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ background: STATUS_COLORS[c.status] }}
                        />
                        <span className="text-white/70">{c.name}</span>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => setActivityCubicle(c)}
                          className="text-blue-400 hover:text-blue-300 transition-colors"
                          title="View activities"
                        >
                          <Info size={12} />
                        </button>
                        <button
                          onClick={() => handleRemovePlaced(c)}
                          className="text-red-400 hover:text-red-300 transition-colors"
                          title="Remove"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Add Cubicle Button */}
            <div className="p-3 border-t border-purple-800/40">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleAddCubicle}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition-all"
                style={{
                  background: 'linear-gradient(135deg, #7c6fcd 0%, #4b8db8 100%)',
                  boxShadow: '0 4px 15px rgba(124,111,205,0.4)',
                }}
              >
                <Plus size={16} />
                Add Cubicle
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Controls */}
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-2">
        {/* Title */}
        <div
          className="px-3 py-1.5 rounded-xl text-xs font-bold text-white/80 flex items-center gap-2"
          style={{
            background: 'rgba(15,12,35,0.9)',
            border: '1px solid rgba(124,111,205,0.3)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
          3D PLATFORM — IPQC FLOOR
        </div>

        {/* Hint */}
        <div
          className="px-3 py-1.5 rounded-xl text-xs text-white/50"
          style={{
            background: 'rgba(15,12,35,0.8)',
            border: '1px solid rgba(124,111,205,0.2)',
            backdropFilter: 'blur(10px)',
          }}
        >
          Drag cubicles from right → Drop on floor
        </div>

        {/* Drop zone indicator when dragging */}
        <AnimatePresence>
          {draggingId && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="px-3 py-1.5 rounded-xl text-xs text-green-300 font-semibold"
              style={{
                background: 'rgba(5,150,105,0.2)',
                border: '1px solid rgba(5,150,105,0.5)',
              }}
            >
              Drop anywhere on the 3D floor!
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Toggle buttons */}
      <div className="absolute top-4 right-72 z-20 flex flex-col gap-2 mr-3">
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowUI(!showUI)}
          className="p-2 rounded-xl text-white/70 hover:text-white transition-all"
          style={{
            background: 'rgba(15,12,35,0.9)',
            border: '1px solid rgba(124,111,205,0.3)',
          }}
          title={showUI ? 'Hide Panel' : 'Show Panel'}
        >
          {showUI ? <EyeOff size={16} /> : <Eye size={16} />}
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setFullscreen(!fullscreen)}
          className="p-2 rounded-xl text-white/70 hover:text-white transition-all"
          style={{
            background: 'rgba(15,12,35,0.9)',
            border: '1px solid rgba(124,111,205,0.3)',
          }}
          title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </motion.button>
      </div>

      {/* Remove dialog */}
      <RemoveDialog
        cubicle={removeCandidate}
        onConfirm={confirmRemove}
        onDismiss={() => setRemoveCandidate(null)}
      />

      {/* Instructions overlay when empty */}
      <AnimatePresence>
        {placedCubicles.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
          >
            <div
              className="text-center p-6 rounded-2xl"
              style={{
                background: 'rgba(15,12,35,0.7)',
                border: '1px dashed rgba(124,111,205,0.4)',
                backdropFilter: 'blur(10px)',
              }}
            >
              <div className="text-5xl mb-3">🏢</div>
              <p className="text-white font-bold text-lg mb-1">3D Platform Ready</p>
              <p className="text-white/50 text-sm">Drag cubicles from the right panel and drop them here</p>
              <p className="text-purple-400 text-xs mt-2">Use mouse to rotate • scroll to zoom • right-click to pan</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
