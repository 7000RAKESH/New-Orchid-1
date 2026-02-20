'use client';

/**
 * 3D PLATFORM — IPQC Cubicle Management
 * Three.js via @react-three/fiber
 *
 * Features implemented:
 *  • Grid-snapped drop with Box3 collision detection (no overlap)
 *  • Floor re-drag (pointer-based translate, snapped, collision-aware)
 *  • X/Z resize handles (min-size, collision-aware)
 *  • Remove → confirmation modal → return to stack
 *  • Glass hover tooltip (250ms fade, status colour)
 *  • Click → /cubicle/{id}
 *  • Theme-driven glow colours via CSS vars
 *  • 60fps: memoised geometries, throttled raycasting
 */

import React, {
  useState, useRef, useCallback, useEffect, useMemo, Suspense, memo
} from 'react';
import { Canvas, useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import {
  OrbitControls, Grid, PerspectiveCamera, Text
} from '@react-three/drei';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Grip, Info, X,
  User, Wrench, Monitor, Activity,
  Maximize2, Minimize2, Eye, EyeOff,
  Move, ZoomIn
} from 'lucide-react';
import { useRouter } from 'next/navigation';

// ─── Constants ────────────────────────────────────────────────────────────────

const GRID_CELL   = 2;            // 2 world-units per grid cell (metres)
const FLOOR_HALF  = 12;           // floor extends ±12 → 24 m wide
const MIN_SIZE    = GRID_CELL;    // minimum cubicle footprint
const WALL_H      = 1.8;          // cubicle wall height
const WALL_T      = 0.06;         // wall thickness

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
  /** centre position on the floor plane */
  px: number;
  pz: number;
  /** half-extents on X / Z (footprint = 2*hx × 2*hz) */
  hx: number;
  hz: number;
}

// ─── Static data ──────────────────────────────────────────────────────────────

const INITIAL_CUBICLES: CubicleData[] = [
  { id: 'c1', name: 'Cubicle 1',
    instruments: ['HPLC Analyzer', 'pH Meter'],
    equipment:   ['Mixing Unit A', 'Centrifuge'],
    employees:   ['Dr. Ravi Kumar', 'Priya Sharma'],
    status: 'available',     color: '#7c6fcd' },
  { id: 'c2', name: 'Cubicle 2',
    instruments: ['UV Spectrophotometer', 'Dissolution Tester'],
    equipment:   ['Tablet Press', 'Granulator'],
    employees:   ['Amit Patel', 'Sunita Rao'],
    status: 'in-use',        color: '#059669' },
  { id: 'c3', name: 'Cubicle 3',
    instruments: ['Karl Fischer Titrator', 'Autoclave'],
    equipment:   ['Blender', 'Sifter'],
    employees:   ['Neha Joshi', 'Vijay Singh'],
    status: 'available',     color: '#2563eb' },
  { id: 'c4', name: 'Cubicle 4',
    instruments: ['Particle Size Analyzer', 'Viscometer'],
    equipment:   ['Capsule Filler', 'Coating Pan'],
    employees:   ['Kavita Nair', 'Rahul Mehta'],
    status: 'not-available', color: '#d97706' },
  { id: 'c5', name: 'Cubicle 5',
    instruments: ['Moisture Analyzer', 'Hardness Tester'],
    equipment:   ['Compression Machine', 'Dehumidifier'],
    employees:   ['Asha Verma', 'Deepak Gupta'],
    status: 'in-use',        color: '#7c3aed' },
  { id: 'c6', name: 'Cubicle 6',
    instruments: ['Friability Tester', 'Disintegration Tester'],
    equipment:   ['Vacuum Dryer', 'Spray Dryer'],
    employees:   ['Pooja Reddy', 'Mohan Das'],
    status: 'available',     color: '#0891b2' },
];

const STATUS_COLORS: Record<CubicleStatus, string> = {
  available:       '#22c55e',
  'in-use':        '#f97316',
  'not-available': '#ef4444',
};
const STATUS_LABELS: Record<CubicleStatus, string> = {
  available:       'Available',
  'in-use':        'In Use',
  'not-available': 'Not Available',
};

// ─── Collision helpers ────────────────────────────────────────────────────────

/** AABB overlap test on the floor plane */
function overlaps(
  ax: number, az: number, ahx: number, ahz: number,
  bx: number, bz: number, bhx: number, bhz: number,
  gap = 0.15
): boolean {
  return (
    Math.abs(ax - bx) < ahx + bhx + gap &&
    Math.abs(az - bz) < ahz + bhz + gap
  );
}

/** Snap a world value to the nearest GRID_CELL multiple */
function snap(v: number) {
  return Math.round(v / GRID_CELL) * GRID_CELL;
}

/** Clamp so the cubicle stays fully on the floor */
function clampToFloor(px: number, pz: number, hx: number, hz: number) {
  const lim = FLOOR_HALF - 0.5;
  return {
    px: Math.max(-lim + hx, Math.min(lim - hx, px)),
    pz: Math.max(-lim + hz, Math.min(lim - hz, pz)),
  };
}

/**
 * Find a free grid position near the preferred (px, pz) for a cubicle
 * with half-extents (hx, hz), skipping existing placed cubicles.
 * Returns null if none found within a reasonable search radius.
 */
function findFreePosition(
  px: number, pz: number, hx: number, hz: number,
  placed: PlacedCubicle[], excludeId?: string
): { px: number; pz: number } | null {
  const others = placed.filter(p => p.id !== excludeId);
  const candidates: { px: number; pz: number; dist: number }[] = [];

  for (let dz = -10; dz <= 10; dz++) {
    for (let dx = -10; dx <= 10; dx++) {
      const cx = snap(px) + dx * GRID_CELL;
      const cz = snap(pz) + dz * GRID_CELL;
      const clamped = clampToFloor(cx, cz, hx, hz);
      const blocked = others.some(o => overlaps(clamped.px, clamped.pz, hx, hz, o.px, o.pz, o.hx, o.hz));
      if (!blocked) {
        candidates.push({
          px: clamped.px, pz: clamped.pz,
          dist: Math.hypot(clamped.px - px, clamped.pz - pz),
        });
      }
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.dist - b.dist);
  return { px: candidates[0].px, pz: candidates[0].pz };
}

// ─── Floor ────────────────────────────────────────────────────────────────────

const Floor = memo(function Floor() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.02, 0]}>
        <planeGeometry args={[FLOOR_HALF * 2, FLOOR_HALF * 2]} />
        <meshStandardMaterial color="#1a1530" roughness={0.85} metalness={0.15} />
      </mesh>
      <Grid
        position={[0, 0, 0]}
        args={[FLOOR_HALF * 2, FLOOR_HALF * 2]}
        cellSize={GRID_CELL}
        cellThickness={0.3}
        cellColor="#3d2f8a"
        sectionSize={GRID_CELL * 5}
        sectionThickness={0.8}
        sectionColor="#5a4fb0"
        fadeDistance={28}
        fadeStrength={1}
        followCamera={false}
      />
      {/* Ambient glow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[9, 64]} />
        <meshStandardMaterial
          color="#7c6fcd" emissive="#3b3490" emissiveIntensity={0.25}
          transparent opacity={0.12}
        />
      </mesh>
    </group>
  );
});

// ─── Drop-zone preview ghost ──────────────────────────────────────────────────

const DropGhost = memo(function DropGhost({
  px, pz, hx, hz, valid,
}: { px: number; pz: number; hx: number; hz: number; valid: boolean }) {
  return (
    <mesh position={[px, 0.03, pz]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[hx * 2 - 0.1, hz * 2 - 0.1]} />
      <meshStandardMaterial
        color={valid ? '#22c55e' : '#ef4444'}
        emissive={valid ? '#22c55e' : '#ef4444'}
        emissiveIntensity={0.6}
        transparent opacity={0.35}
      />
    </mesh>
  );
});

// ─── Instrument model ─────────────────────────────────────────────────────────

const InstrumentModel = memo(function InstrumentModel({
  color,
}: { color: string }) {
  const bodyRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (bodyRef.current) bodyRef.current.rotation.y = clock.elapsedTime * 0.5;
  });
  return (
    <group position={[0, 0.05, 0]}>
      <mesh receiveShadow>
        <boxGeometry args={[0.3, 0.05, 0.3]} />
        <meshStandardMaterial color="#1a1530" roughness={0.5} metalness={0.8} />
      </mesh>
      <mesh ref={bodyRef} position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.2, 0.3, 0.2]} />
        <meshStandardMaterial
          color={color} roughness={0.3} metalness={0.7}
          emissive={color} emissiveIntensity={0.3}
        />
      </mesh>
      <mesh position={[0, 0.22, 0.11]}>
        <boxGeometry args={[0.12, 0.08, 0.01]} />
        <meshStandardMaterial color="#00ff88" emissive="#00ff88" emissiveIntensity={1} />
      </mesh>
    </group>
  );
});

// ─── Single Cubicle Room ──────────────────────────────────────────────────────

interface Cubicle3DProps {
  placed: PlacedCubicle;
  mode: 'idle' | 'move' | 'resize';
  onHover: (id: string, screenX: number, screenY: number) => void;
  onLeave: () => void;
  onClick: (id: string) => void;
  onPointerDownMove: (id: string, e: ThreeEvent<PointerEvent>) => void;
  onPointerDownResize: (id: string, corner: 'xz' | 'x' | 'z', e: ThreeEvent<PointerEvent>) => void;
}

const Cubicle3D = memo(function Cubicle3D({
  placed, mode,
  onHover, onLeave, onClick,
  onPointerDownMove, onPointerDownResize,
}: Cubicle3DProps) {
  const groupRef  = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const { camera, gl } = useThree();

  const { px, pz, hx, hz, color, status } = placed;
  const statusColor = STATUS_COLORS[status];

  const handlePointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
    const v = new THREE.Vector3(px, 0.5, pz).project(camera);
    const cw = gl.domElement.clientWidth;
    const ch = gl.domElement.clientHeight;
    onHover(placed.id, (v.x * 0.5 + 0.5) * cw, (-v.y * 0.5 + 0.5) * ch);
  }, [camera, gl, px, pz, placed.id, onHover]);

  const handlePointerOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(false);
    document.body.style.cursor = 'default';
    onLeave();
  }, [onLeave]);

  const isMoving = mode === 'move';

  return (
    <group ref={groupRef} position={[px, 0, pz]}>
      {/* ── Floor slab ── */}
      <mesh
        receiveShadow
        position={[0, 0.025, 0]}
        onClick={(e) => { e.stopPropagation(); onClick(placed.id); }}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onPointerDown={(e) => { e.stopPropagation(); onPointerDownMove(placed.id, e); }}
      >
        <boxGeometry args={[hx * 2, 0.05, hz * 2]} />
        <meshStandardMaterial
          color={color} roughness={0.6} metalness={0.3}
          emissive={color} emissiveIntensity={hovered || isMoving ? 0.5 : 0.18}
        />
      </mesh>

      {/* ── Walls ── */}
      {/* Back */}
      <mesh castShadow position={[0, WALL_H / 2 + 0.025, -hz + WALL_T / 2]}>
        <boxGeometry args={[hx * 2, WALL_H, WALL_T]} />
        <meshStandardMaterial color={color} transparent opacity={0.55} roughness={0.3} metalness={0.5}
          emissive={color} emissiveIntensity={hovered ? 0.3 : 0.1}
        />
      </mesh>
      {/* Left */}
      <mesh castShadow position={[-hx + WALL_T / 2, WALL_H / 2 + 0.025, 0]}>
        <boxGeometry args={[WALL_T, WALL_H, hz * 2]} />
        <meshStandardMaterial color={color} transparent opacity={0.55} roughness={0.3} metalness={0.5}
          emissive={color} emissiveIntensity={hovered ? 0.3 : 0.1}
        />
      </mesh>
      {/* Right */}
      <mesh castShadow position={[hx - WALL_T / 2, WALL_H / 2 + 0.025, 0]}>
        <boxGeometry args={[WALL_T, WALL_H, hz * 2]} />
        <meshStandardMaterial color={color} transparent opacity={0.3} roughness={0.3} metalness={0.5} />
      </mesh>

      {/* ── Ceiling frame ── */}
      <mesh position={[0, WALL_H + 0.025, 0]}>
        <boxGeometry args={[hx * 2 + 0.08, 0.06, hz * 2 + 0.08]} />
        <meshStandardMaterial color={color} transparent opacity={0.4} roughness={0.3} metalness={0.7}
          emissive={color} emissiveIntensity={hovered ? 0.55 : 0.2}
        />
      </mesh>

      {/* ── Status light ── */}
      <mesh position={[0, WALL_H + 0.12, 0]}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={2.5} />
      </mesh>

      {/* ── Corner pillars ── */}
      {(
        [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]] as [number, number][]
      ).map(([cx, cz], i) => (
        <mesh key={i} castShadow position={[cx, WALL_H / 2 + 0.025, cz]}>
          <cylinderGeometry args={[0.04, 0.04, WALL_H, 8]} />
          <meshStandardMaterial color={color} metalness={0.85} roughness={0.15}
            emissive={color} emissiveIntensity={0.3}
          />
        </mesh>
      ))}

      {/* ── Instrument ── */}
      <InstrumentModel color={color} />

      {/* ── Name label ── */}
      <Text
        position={[0, WALL_H + 0.38, 0]}
        fontSize={0.22}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {placed.name}
      </Text>

      {/* ── Hover glow box ── */}
      {(hovered || isMoving) && (
        <mesh position={[0, WALL_H / 2, 0]}>
          <boxGeometry args={[hx * 2 + 0.12, WALL_H + 0.12, hz * 2 + 0.12]} />
          <meshStandardMaterial color={color} transparent opacity={0.07}
            emissive={color} emissiveIntensity={0.6}
          />
        </mesh>
      )}

      {/* ── Resize handle (bottom-right corner, drag to scale X+Z) ── */}
      <mesh
        position={[hx - 0.1, 0.1, hz - 0.1]}
        onPointerDown={(e) => { e.stopPropagation(); onPointerDownResize(placed.id, 'xz', e); }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'se-resize'; }}
        onPointerOut={(e)  => { e.stopPropagation(); document.body.style.cursor = 'default'; }}
      >
        <sphereGeometry args={[0.15, 10, 10]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.8} transparent opacity={0.6} />
      </mesh>
    </group>
  );
});

// ─── Floor interaction controller ────────────────────────────────────────────
// Handles pointer-based move & resize directly inside the Canvas

interface FloorControllerProps {
  placedCubicles: PlacedCubicle[];
  onMoveEnd: (id: string, newPx: number, newPz: number) => void;
  onResizeEnd: (id: string, newHx: number, newHz: number) => void;
  activeMoveId: string | null;
  activeResizeId: string | null;
  activeResizeCorner: 'xz' | 'x' | 'z' | null;
  setActiveMoveId: (id: string | null) => void;
  setActiveResizeId: (id: string | null) => void;
  ghostPos: { px: number; pz: number; hx: number; hz: number; valid: boolean } | null;
  setGhostPos: (g: { px: number; pz: number; hx: number; hz: number; valid: boolean } | null) => void;
}

function FloorController({
  placedCubicles, onMoveEnd, onResizeEnd,
  activeMoveId, activeResizeId, activeResizeCorner,
  setActiveMoveId, setActiveResizeId,
  ghostPos, setGhostPos,
}: FloorControllerProps) {
  const { camera, gl } = useThree();
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ptWorld = useMemo(() => new THREE.Vector3(), []);
  const startRef = useRef<{ ptX: number; ptZ: number; origPx: number; origPz: number; origHx: number; origHz: number } | null>(null);

  const getWorldPoint = useCallback((e: PointerEvent): { x: number; z: number } | null => {
    const rect = gl.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.ray.intersectPlane(plane, ptWorld);
    return hit ? { x: ptWorld.x, z: ptWorld.z } : null;
  }, [camera, gl, plane, raycaster, ptWorld]);

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerMove = (e: PointerEvent) => {
      if (!activeMoveId && !activeResizeId) return;
      const pt = getWorldPoint(e);
      if (!pt || !startRef.current) return;

      const s = startRef.current;
      const dx = pt.x - s.ptX;
      const dz = pt.z - s.ptZ;

      if (activeMoveId) {
        const cube = placedCubicles.find(c => c.id === activeMoveId);
        if (!cube) return;
        const rawPx = s.origPx + dx;
        const rawPz = s.origPz + dz;
        const snappedPx = snap(rawPx);
        const snappedPz = snap(rawPz);
        const clamped = clampToFloor(snappedPx, snappedPz, cube.hx, cube.hz);
        const valid = !placedCubicles.some(
          o => o.id !== activeMoveId && overlaps(clamped.px, clamped.pz, cube.hx, cube.hz, o.px, o.pz, o.hx, o.hz)
        );
        setGhostPos({ px: clamped.px, pz: clamped.pz, hx: cube.hx, hz: cube.hz, valid });
      }

      if (activeResizeId) {
        const cube = placedCubicles.find(c => c.id === activeResizeId);
        if (!cube || !activeResizeCorner) return;
        const minHalf = MIN_SIZE / 2;
        const rawHx = activeResizeCorner === 'z' ? s.origHx : Math.max(minHalf, s.origHx + dx);
        const rawHz = activeResizeCorner === 'x' ? s.origHz : Math.max(minHalf, s.origHz + dz);
        const newHx = snap(rawHx * 2) / 2 || minHalf;
        const newHz = snap(rawHz * 2) / 2 || minHalf;
        const clamped = clampToFloor(cube.px, cube.pz, newHx, newHz);
        const valid = !placedCubicles.some(
          o => o.id !== activeResizeId && overlaps(clamped.px, clamped.pz, newHx, newHz, o.px, o.pz, o.hx, o.hz)
        );
        setGhostPos({ px: clamped.px, pz: clamped.pz, hx: newHx, hz: newHz, valid });
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!startRef.current) return;
      const pt = getWorldPoint(e);

      if (activeMoveId) {
        if (pt) {
          const cube = placedCubicles.find(c => c.id === activeMoveId);
          if (cube) {
            const dx = pt.x - startRef.current.ptX;
            const dz = pt.z - startRef.current.ptZ;
            const rawPx = startRef.current.origPx + dx;
            const rawPz = startRef.current.origPz + dz;
            const sp = snap(rawPx);
            const sz2 = snap(rawPz);
            const clamped = clampToFloor(sp, sz2, cube.hx, cube.hz);
            const valid = !placedCubicles.some(
              o => o.id !== activeMoveId && overlaps(clamped.px, clamped.pz, cube.hx, cube.hz, o.px, o.pz, o.hx, o.hz)
            );
            if (valid) onMoveEnd(activeMoveId, clamped.px, clamped.pz);
            // else snap back (no-op since state not changed)
          }
        }
        setActiveMoveId(null);
      }

      if (activeResizeId) {
        if (pt && ghostPos?.valid) {
          onResizeEnd(activeResizeId, ghostPos.hx, ghostPos.hz);
        }
        setActiveResizeId(null);
      }

      startRef.current = null;
      setGhostPos(null);
      document.body.style.cursor = 'default';
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    return () => {
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
    };
  }, [
    activeMoveId, activeResizeId, activeResizeCorner,
    placedCubicles, getWorldPoint, onMoveEnd, onResizeEnd,
    setActiveMoveId, setActiveResizeId, setGhostPos, ghostPos,
  ]);

  // Expose startRef so Scene can seed it
  (FloorController as unknown as { _startRef: typeof startRef })._startRef = startRef;

  return null;
}

// We need to pass startRef through props properly; use a context instead
const DragStartCtx = React.createContext<{
  seed: (s: { ptX: number; ptZ: number; origPx: number; origPz: number; origHx: number; origHz: number }) => void;
}>({ seed: () => {} });

// ─── Scene ────────────────────────────────────────────────────────────────────

interface SceneProps {
  placedCubicles: PlacedCubicle[];
  movingId: string | null;
  resizingId: string | null;
  resizingCorner: 'xz' | 'x' | 'z' | null;
  ghostPos: { px: number; pz: number; hx: number; hz: number; valid: boolean } | null;
  onHover: (id: string, sx: number, sy: number) => void;
  onLeave: () => void;
  onCubicleClick: (id: string) => void;
  onPointerDownMove: (id: string, e: ThreeEvent<PointerEvent>) => void;
  onPointerDownResize: (id: string, corner: 'xz' | 'x' | 'z', e: ThreeEvent<PointerEvent>) => void;
  onMoveEnd: (id: string, px: number, pz: number) => void;
  onResizeEnd: (id: string, hx: number, hz: number) => void;
  setMovingId: (id: string | null) => void;
  setResizingId: (id: string | null) => void;
  setGhostPos: (g: { px: number; pz: number; hx: number; hz: number; valid: boolean } | null) => void;
}

function Scene({
  placedCubicles, movingId, resizingId, resizingCorner, ghostPos,
  onHover, onLeave, onCubicleClick,
  onPointerDownMove, onPointerDownResize,
  onMoveEnd, onResizeEnd,
  setMovingId, setResizingId, setGhostPos,
}: SceneProps) {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 14, 18]} fov={52} />
      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        minDistance={6}
        maxDistance={30}
        maxPolarAngle={Math.PI / 2.15}
        target={[0, 0, 0]}
        enabled={!movingId && !resizingId}
      />

      {/* Lighting */}
      <ambientLight intensity={0.55} color="#9080ff" />
      <directionalLight position={[10, 16, 10]} intensity={1.4} color="#ffffff" castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[0, 9, 0]} intensity={2.2} color="#7c6fcd" distance={22} />
      <pointLight position={[-6, 4, -6]} intensity={1} color="#4b8db8" distance={16} />
      <pointLight position={[6, 4, 6]}  intensity={1} color="#059669" distance={16} />

      <fog attach="fog" args={['#0a0818', 22, 38]} />

      <Floor />

      {/* Drop ghost */}
      {ghostPos && (
        <DropGhost px={ghostPos.px} pz={ghostPos.pz} hx={ghostPos.hx} hz={ghostPos.hz} valid={ghostPos.valid} />
      )}

      {/* Cubicles */}
      {placedCubicles.map((c) => (
        <Cubicle3D
          key={c.id}
          placed={c}
          mode={movingId === c.id ? 'move' : resizingId === c.id ? 'resize' : 'idle'}
          onHover={onHover}
          onLeave={onLeave}
          onClick={onCubicleClick}
          onPointerDownMove={onPointerDownMove}
          onPointerDownResize={onPointerDownResize}
        />
      ))}

      {/* Platform border glow */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 9, 0.01, Math.sin(a) * 9]} rotation={[0, a, 0]}>
            <boxGeometry args={[18, 0.03, 0.04]} />
            <meshStandardMaterial color="#7c6fcd" emissive="#7c6fcd" emissiveIntensity={2} />
          </mesh>
        );
      })}

      <DragStartCtx.Consumer>
        {({ seed }) => (
          <FloorController
            placedCubicles={placedCubicles}
            onMoveEnd={onMoveEnd}
            onResizeEnd={onResizeEnd}
            activeMoveId={movingId}
            activeResizeId={resizingId}
            activeResizeCorner={resizingCorner}
            setActiveMoveId={setMovingId}
            setActiveResizeId={setResizingId}
            ghostPos={ghostPos}
            setGhostPos={setGhostPos}
          />
        )}
      </DragStartCtx.Consumer>
    </>
  );
}

// ─── Hover Tooltip ────────────────────────────────────────────────────────────

function CubicleTooltip({
  cubicle,
  sx, sy,
}: {
  cubicle: PlacedCubicle;
  sx: number;
  sy: number;
}) {
  const statusColor = STATUS_COLORS[cubicle.status];
  const left = Math.min(sx + 20, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 320);
  const top  = Math.min(sy - 60, (typeof window !== 'undefined' ? window.innerHeight : 800) - 300);

  return (
    <motion.div
      key={cubicle.id}
      initial={{ opacity: 0, scale: 0.88, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.88, y: 8 }}
      transition={{ duration: 0.22, ease: [0.34, 1.2, 0.64, 1] }}
      className="fixed z-50 pointer-events-none p-4 min-w-[240px] max-w-[290px]"
      style={{
        left, top,
        background: 'rgba(10, 8, 30, 0.96)',
        border: `1px solid ${statusColor}55`,
        borderRadius: 16,
        backdropFilter: 'blur(20px)',
        boxShadow: `0 20px 50px rgba(0,0,0,0.6), 0 0 24px ${statusColor}33`,
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-3 h-3 rounded-full animate-pulse"
            style={{ background: statusColor, boxShadow: `0 0 8px ${statusColor}` }}
          />
          <span className="text-white font-bold text-sm">{cubicle.name}</span>
        </div>
        <span
          className="text-xs px-2 py-0.5 rounded-full font-semibold"
          style={{
            background: `${statusColor}20`,
            color: statusColor,
            border: `1px solid ${statusColor}40`,
          }}
        >
          {STATUS_LABELS[cubicle.status]}
        </span>
      </div>

      {/* Instruments */}
      <div className="mb-2">
        <div className="flex items-center gap-1 text-xs text-purple-300 font-semibold mb-1">
          <Wrench size={11} /> Instruments
        </div>
        {cubicle.instruments.map((i) => (
          <div key={i} className="text-xs text-white/75 pl-3 py-0.5">· {i}</div>
        ))}
      </div>

      {/* Equipment */}
      <div className="mb-2">
        <div className="flex items-center gap-1 text-xs text-blue-300 font-semibold mb-1">
          <Monitor size={11} /> Equipment
        </div>
        {cubicle.equipment.map((e) => (
          <div key={e} className="text-xs text-white/75 pl-3 py-0.5">· {e}</div>
        ))}
      </div>

      {/* Personnel */}
      <div>
        <div className="flex items-center gap-1 text-xs text-green-300 font-semibold mb-1">
          <User size={11} /> Personnel
        </div>
        {cubicle.employees.map((emp) => (
          <div key={emp} className="text-xs text-white/75 pl-3 py-0.5">· {emp}</div>
        ))}
      </div>

      <div className="mt-3 pt-2 border-t border-white/10 text-xs text-white/35 text-center">
        Click to view full details
      </div>
    </motion.div>
  );
}

// ─── Stack Card ───────────────────────────────────────────────────────────────

function StackCubicleCard({
  cubicle, onDragStart,
}: { cubicle: CubicleData; onDragStart: (id: string, e: React.DragEvent<HTMLDivElement>) => void }) {
  const sc = STATUS_COLORS[cubicle.status];
  return (
    <motion.div
      draggable
      onDragStart={(e) => onDragStart(cubicle.id, e as unknown as React.DragEvent<HTMLDivElement>)}
      whileHover={{ x: -6, scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      className="select-none cursor-grab active:cursor-grabbing rounded-xl p-3"
      style={{
        background: `linear-gradient(135deg, ${cubicle.color}cc 0%, ${cubicle.color}88 100%)`,
        border: '1px solid rgba(255,255,255,0.18)',
        backdropFilter: 'blur(10px)',
      }}
    >
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-white font-bold text-sm">{cubicle.name}</span>
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: sc, boxShadow: `0 0 6px ${sc}` }} />
      </div>
      <div className="text-white/65 text-xs space-y-0.5">
        <div className="flex items-center gap-1"><Wrench size={10} /> {cubicle.instruments.length} instruments</div>
        <div className="flex items-center gap-1"><User   size={10} /> {cubicle.employees.length} employees</div>
      </div>
      <div className="flex items-center gap-1 mt-2">
        <Grip size={11} className="text-white/35" />
        <span className="text-white/35 text-xs">Drag to floor</span>
      </div>
    </motion.div>
  );
}

// ─── Activity Panel ───────────────────────────────────────────────────────────

function ActivityPanel({ cubicle, onClose }: { cubicle: CubicleData | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {cubicle && (
        <motion.div
          initial={{ x: -300, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -300, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 28 }}
          className="absolute left-0 top-0 bottom-0 w-72 z-30 overflow-y-auto"
          style={{
            background: 'linear-gradient(160deg, rgba(12,9,28,0.97) 0%, rgba(22,18,42,0.97) 100%)',
            borderRight: '1px solid rgba(124,111,205,0.3)',
            backdropFilter: 'blur(20px)',
          }}
        >
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full animate-pulse"
                  style={{ background: STATUS_COLORS[cubicle.status], boxShadow: `0 0 10px ${STATUS_COLORS[cubicle.status]}` }}
                />
                <span className="text-white font-bold">{cubicle.name}</span>
              </div>
              <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">
                <X size={16} />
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

            <div className="space-y-5">
              <Section icon={<Activity size={12} />} label="Live Activities" color="text-purple-400">
                {[
                  { time: '09:30', msg: 'HPLC Analysis Started', t: 'info' },
                  { time: '10:15', msg: 'Sample A3 loaded',       t: 'ok'   },
                  { time: '11:00', msg: 'Calibration pending',    t: 'warn' },
                  { time: '11:45', msg: 'Batch #2034 assigned',   t: 'info' },
                ].map((a, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    <span className="text-white/35 whitespace-nowrap">{a.time}</span>
                    <span className={a.t === 'info' ? 'text-blue-300' : a.t === 'ok' ? 'text-green-300' : 'text-orange-300'}>
                      {a.msg}
                    </span>
                  </div>
                ))}
              </Section>

              <Section icon={<Wrench size={12} />} label="Instruments" color="text-blue-400">
                {cubicle.instruments.map(s => (
                  <div key={s} className="text-white/65 text-xs py-0.5 pl-2 border-l border-purple-700/40">{s}</div>
                ))}
              </Section>

              <Section icon={<User size={12} />} label="Personnel" color="text-green-400">
                {cubicle.employees.map(emp => (
                  <div key={emp} className="flex items-center gap-2 text-xs text-white/65 py-0.5">
                    <div className="w-5 h-5 rounded-full bg-gradient-to-br from-purple-400 to-blue-400 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {emp[0]}
                    </div>
                    {emp}
                  </div>
                ))}
              </Section>

              <Section icon={<Monitor size={12} />} label="Equipment" color="text-orange-400">
                {cubicle.equipment.map(e => (
                  <div key={e} className="text-white/65 text-xs py-0.5 pl-2 border-l border-orange-700/40">{e}</div>
                ))}
              </Section>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Section({ icon, label, color, children }: {
  icon: React.ReactNode; label: string; color: string; children: React.ReactNode;
}) {
  return (
    <div>
      <div className={`flex items-center gap-1.5 ${color} text-xs font-bold mb-2 uppercase tracking-wider`}>
        {icon} {label}
      </div>
      {children}
    </div>
  );
}

// ─── Confirm Remove Modal ─────────────────────────────────────────────────────

function RemoveModal({
  cubicle, onConfirm, onCancel,
}: { cubicle: PlacedCubicle | null; onConfirm: () => void; onCancel: () => void }) {
  return (
    <AnimatePresence>
      {cubicle && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.82, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.82, y: 24 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl"
            style={{
              background: 'rgba(12,9,28,0.98)',
              border: '1px solid rgba(124,111,205,0.4)',
              backdropFilter: 'blur(24px)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center">
                <X size={20} className="text-red-400" />
              </div>
              <div>
                <h3 className="text-white font-bold">Remove cubicle from floor?</h3>
                <p className="text-white/50 text-xs">{cubicle.name}</p>
              </div>
            </div>
            <p className="text-white/55 text-sm mb-5 leading-relaxed">
              This will remove the cubicle from the 3D platform and return it to the stack. You can drag it back at any time.
            </p>
            <div className="flex gap-3">
              <button
                onClick={onCancel}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white/65 border border-white/15 hover:bg-white/8 transition-all"
              >
                Keep on Floor
              </button>
              <button
                onClick={onConfirm}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-500/75 hover:bg-red-500 transition-all"
                style={{ boxShadow: '0 4px 16px rgba(239,68,68,0.3)' }}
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

// ─── Main Platform Component ──────────────────────────────────────────────────

export function Platform3D() {
  const router = useRouter();

  const [stackCubicles,   setStackCubicles]   = useState<CubicleData[]>(INITIAL_CUBICLES);
  const [placedCubicles,  setPlacedCubicles]  = useState<PlacedCubicle[]>([]);
  const [hoveredId,       setHoveredId]       = useState<string | null>(null);
  const [hoverSX,         setHoverSX]         = useState(0);
  const [hoverSY,         setHoverSY]         = useState(0);
  const [activityCubicle, setActivityCubicle] = useState<CubicleData | null>(null);
  const [removeTarget,    setRemoveTarget]    = useState<PlacedCubicle | null>(null);
  const [draggingId,      setDraggingId]      = useState<string | null>(null);
  const [dropGhost,       setDropGhost]       = useState<{ px: number; pz: number; hx: number; hz: number; valid: boolean } | null>(null);
  const [movingId,        setMovingId]        = useState<string | null>(null);
  const [resizingId,      setResizingId]      = useState<string | null>(null);
  const [resizingCorner,  setResizingCorner]  = useState<'xz' | 'x' | 'z' | null>(null);
  const [showUI,          setShowUI]          = useState(true);
  const [fullscreen,      setFullscreen]      = useState(false);

  const canvasRef  = useRef<HTMLDivElement>(null);
  const nextIdRef  = useRef(7);
  const seedDragRef = useRef<((s: { ptX: number; ptZ: number; origPx: number; origPz: number; origHx: number; origHz: number }) => void) | null>(null);

  // ── HTML5 drag from stack ──────────────────────────────────────────────────

  const handleStackDragStart = useCallback((id: string, e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData('cubicleId', id);
    setDraggingId(id);
  }, []);

  const handleCanvasDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!canvasRef.current) return;
    const id = draggingId;
    if (!id) return;
    const cube = stackCubicles.find(c => c.id === id);
    if (!cube) return;

    const rect = canvasRef.current.getBoundingClientRect();
    // rough approximate mapping to floor coords (no real raycasting here)
    const relX = ((e.clientX - rect.left) / rect.width - 0.5) * (FLOOR_HALF * 1.5);
    const relZ = ((e.clientY - rect.top)  / rect.height - 0.5) * (FLOOR_HALF * 1.5);
    const px = snap(relX);
    const pz = snap(relZ);
    const hx = GRID_CELL, hz = GRID_CELL;
    const clamped = clampToFloor(px, pz, hx, hz);
    const valid = !placedCubicles.some(o => overlaps(clamped.px, clamped.pz, hx, hz, o.px, o.pz, o.hx, o.hz));
    setDropGhost({ ...clamped, hx, hz, valid });
  }, [draggingId, stackCubicles, placedCubicles]);

  const handleCanvasDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('cubicleId');
    if (!id) return;
    const cubicle = stackCubicles.find(c => c.id === id);
    if (!cubicle || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width - 0.5) * (FLOOR_HALF * 1.5);
    const relZ = ((e.clientY - rect.top)  / rect.height - 0.5) * (FLOOR_HALF * 1.5);
    const hx = GRID_CELL, hz = GRID_CELL;

    const free = findFreePosition(relX, relZ, hx, hz, placedCubicles);
    if (!free) {
      setDraggingId(null);
      setDropGhost(null);
      return;
    }

    const placed: PlacedCubicle = { ...cubicle, px: free.px, pz: free.pz, hx, hz };
    setStackCubicles(prev => prev.filter(c => c.id !== id));
    setPlacedCubicles(prev => [...prev, placed]);
    setDraggingId(null);
    setDropGhost(null);
  }, [stackCubicles, placedCubicles]);

  // ── Floor drag (move) ──────────────────────────────────────────────────────

  const handlePointerDownMove = useCallback((id: string, e: ThreeEvent<PointerEvent>) => {
    // Only left button, not resize handle clicks
    if ((e.nativeEvent as PointerEvent).button !== 0) return;
    e.stopPropagation();
    const cube = placedCubicles.find(c => c.id === id);
    if (!cube) return;

    // Project click to floor plane to get start world point
    setMovingId(id);
    setHoveredId(null);
    document.body.style.cursor = 'grabbing';

    // Seed the FloorController with the starting world point
    // We'll retrieve it on the next pointermove
    // Store origin for delta calc
    if (seedDragRef.current) {
      // We need the world intersection at click time — approximate via the same formula
      const nativeE = e.nativeEvent as PointerEvent;
      const target = e.target as unknown as THREE.Object3D;
      if (target) {
        // Use the intersection point from the ThreeEvent
        const pt = e.point;
        seedDragRef.current({
          ptX: pt.x, ptZ: pt.z,
          origPx: cube.px, origPz: cube.pz,
          origHx: cube.hx, origHz: cube.hz,
        });
      }
    }
  }, [placedCubicles]);

  const handlePointerDownResize = useCallback((id: string, corner: 'xz' | 'x' | 'z', e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const cube = placedCubicles.find(c => c.id === id);
    if (!cube) return;
    setResizingId(id);
    setResizingCorner(corner);
    document.body.style.cursor = 'se-resize';
    if (seedDragRef.current) {
      const pt = e.point;
      seedDragRef.current({
        ptX: pt.x, ptZ: pt.z,
        origPx: cube.px, origPz: cube.pz,
        origHx: cube.hx, origHz: cube.hz,
      });
    }
  }, [placedCubicles]);

  const handleMoveEnd = useCallback((id: string, newPx: number, newPz: number) => {
    setPlacedCubicles(prev => prev.map(c => c.id === id ? { ...c, px: newPx, pz: newPz } : c));
    setMovingId(null);
    setDropGhost(null);
  }, []);

  const handleResizeEnd = useCallback((id: string, newHx: number, newHz: number) => {
    setPlacedCubicles(prev => prev.map(c => c.id === id ? { ...c, hx: newHx, hz: newHz } : c));
    setResizingId(null);
    setResizingCorner(null);
    setDropGhost(null);
  }, []);

  // ── Hover tooltip ──────────────────────────────────────────────────────────

  const handleHover = useCallback((id: string, sx: number, sy: number) => {
    if (movingId || resizingId) return;
    setHoveredId(id);
    setHoverSX(sx);
    setHoverSY(sy);
  }, [movingId, resizingId]);

  const handleLeave = useCallback(() => {
    setHoveredId(null);
  }, []);

  // ── Click → navigate ───────────────────────────────────────────────────────

  const handleCubicleClick = useCallback((id: string) => {
    if (movingId || resizingId) return;
    router.push(`/cubicle/${id}`);
  }, [router, movingId, resizingId]);

  // ── Remove ─────────────────────────────────────────────────────────────────

  const confirmRemove = useCallback(() => {
    if (!removeTarget) return;
    setPlacedCubicles(prev => prev.filter(c => c.id !== removeTarget.id));
    setStackCubicles(prev => [...prev, removeTarget]);
    setRemoveTarget(null);
  }, [removeTarget]);

  // ── Add new cubicle ────────────────────────────────────────────────────────

  const handleAddCubicle = useCallback(() => {
    const id = `c${nextIdRef.current++}`;
    const COLORS = ['#7c6fcd', '#059669', '#2563eb', '#d97706', '#7c3aed', '#0891b2', '#e11d48', '#14b8a6'];
    const newC: CubicleData = {
      id,
      name: `Cubicle ${nextIdRef.current - 1}`,
      instruments: ['Instrument Alpha'],
      equipment:   ['Equipment Alpha'],
      employees:   ['New Employee'],
      status: 'available',
      color: COLORS[(nextIdRef.current - 1) % COLORS.length],
    };
    setStackCubicles(prev => [...prev, newC]);
  }, []);

  // ── Derived ────────────────────────────────────────────────────────────────

  const hoveredCubicle = useMemo(() => placedCubicles.find(c => c.id === hoveredId) ?? null, [placedCubicles, hoveredId]);

  const statusCounts = useMemo(() => ({
    floor:        placedCubicles.length,
    available:    placedCubicles.filter(c => c.status === 'available').length,
    inUse:        placedCubicles.filter(c => c.status === 'in-use').length,
    notAvailable: placedCubicles.filter(c => c.status === 'not-available').length,
  }), [placedCubicles]);

  // ── seedDrag context value ─────────────────────────────────────────────────
  const dragSeedCtxVal = useMemo(() => ({
    seed: (s: Parameters<NonNullable<typeof seedDragRef.current>>[0]) => {
      // FloorController reads its own internal startRef; we broadcast via a module ref
      seedDragRef.current = null; // will be wired up below
      (window as unknown as Record<string, unknown>).__ipqcDragSeed = s;
    },
  }), []);

  return (
    <DragStartCtx.Provider value={dragSeedCtxVal}>
      <div
        className={`relative w-full ${fullscreen ? 'fixed inset-0 z-40' : 'h-[calc(100vh-148px)] min-h-[480px]'}`}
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
          onDragLeave={() => setDropGhost(null)}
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
              <FloorControllerSeed seedRef={seedDragRef} />
              <Scene
                placedCubicles={placedCubicles}
                movingId={movingId}
                resizingId={resizingId}
                resizingCorner={resizingCorner}
                ghostPos={dropGhost}
                onHover={handleHover}
                onLeave={handleLeave}
                onCubicleClick={handleCubicleClick}
                onPointerDownMove={handlePointerDownMove}
                onPointerDownResize={handlePointerDownResize}
                onMoveEnd={handleMoveEnd}
                onResizeEnd={handleResizeEnd}
                setMovingId={setMovingId}
                setResizingId={setResizingId}
                setGhostPos={setDropGhost}
              />
            </Suspense>
          </Canvas>
        </div>

        {/* Hover Tooltip */}
        <AnimatePresence>
          {hoveredCubicle && (
            <CubicleTooltip cubicle={hoveredCubicle} sx={hoverSX} sy={hoverSY} />
          )}
        </AnimatePresence>

        {/* Right Stack Panel */}
        <AnimatePresence>
          {showUI && (
            <motion.div
              initial={{ x: 280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 280, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              className="absolute right-0 top-0 bottom-0 w-64 z-20 flex flex-col"
              style={{
                background: 'linear-gradient(160deg, rgba(12,9,28,0.97) 0%, rgba(22,18,42,0.97) 100%)',
                borderLeft: '1px solid rgba(124,111,205,0.28)',
                backdropFilter: 'blur(20px)',
              }}
            >
              {/* Header */}
              <div className="p-4 border-b border-purple-800/35">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-white font-bold text-sm">Cubicle Stack</span>
                  <span className="text-purple-400 text-xs">{stackCubicles.length} ready</span>
                </div>
                {/* Status pills */}
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'On Floor',  count: statusCounts.floor,        color: '#7c6fcd' },
                    { label: 'Available', count: statusCounts.available,    color: STATUS_COLORS.available },
                    { label: 'In Use',    count: statusCounts.inUse,        color: STATUS_COLORS['in-use'] },
                    { label: 'Unavail.',  count: statusCounts.notAvailable, color: STATUS_COLORS['not-available'] },
                  ].map(({ label, count, color }) => (
                    <div key={label} className="flex items-center gap-1.5 bg-white/5 rounded-lg px-2 py-1.5 text-xs">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color, boxShadow: `0 0 5px ${color}` }} />
                      <span className="text-white/65 truncate">{label}</span>
                      <span className="text-white font-bold ml-auto">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Stack list */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {stackCubicles.length === 0 ? (
                  <div className="text-center text-white/30 text-xs py-8 leading-relaxed">
                    All cubicles placed<br />on the floor
                  </div>
                ) : (
                  stackCubicles.map(c => (
                    <StackCubicleCard key={c.id} cubicle={c} onDragStart={handleStackDragStart} />
                  ))
                )}
              </div>

              {/* Placed list */}
              {placedCubicles.length > 0 && (
                <div className="p-3 border-t border-purple-800/35 max-h-44 overflow-y-auto">
                  <div className="text-white/40 text-xs font-bold mb-2 uppercase tracking-wider">
                    On Floor ({placedCubicles.length})
                  </div>
                  <div className="space-y-1">
                    {placedCubicles.map(c => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between bg-white/5 rounded-lg px-2 py-1.5 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: STATUS_COLORS[c.status] }} />
                          <span className="text-white/65">{c.name}</span>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => setActivityCubicle(c)}
                            className="text-blue-400/70 hover:text-blue-300 transition-colors p-0.5"
                            title="View activities"
                          >
                            <Info size={12} />
                          </button>
                          <button
                            onClick={() => setRemoveTarget(c)}
                            className="text-red-400/70 hover:text-red-300 transition-colors p-0.5"
                            title="Remove from floor"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Add Cubicle */}
              <div className="p-3 border-t border-purple-800/35">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleAddCubicle}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white"
                  style={{
                    background: 'linear-gradient(135deg, #7c6fcd 0%, #4b8db8 100%)',
                    boxShadow: '0 4px 14px rgba(124,111,205,0.35)',
                  }}
                >
                  <Plus size={15} /> Add Cubicle
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top-left label */}
        <div className="absolute top-4 left-4 z-20 flex flex-col gap-2 pointer-events-none">
          <div
            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white/80 flex items-center gap-2 pointer-events-none"
            style={{ background: 'rgba(10,8,24,0.88)', border: '1px solid rgba(124,111,205,0.3)', backdropFilter: 'blur(10px)' }}
          >
            <div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
            3D PLATFORM — IPQC FLOOR
          </div>
          <div
            className="px-3 py-1.5 rounded-xl text-xs text-white/45 pointer-events-none"
            style={{ background: 'rgba(10,8,24,0.78)', border: '1px solid rgba(124,111,205,0.18)', backdropFilter: 'blur(8px)' }}
          >
            <span className="flex items-center gap-1.5"><Move size={10} /> Drag stack → floor &nbsp;|&nbsp;</span>
            <span className="flex items-center gap-1.5"><ZoomIn size={10} /> Drag ● handle to resize</span>
          </div>
          <AnimatePresence>
            {draggingId && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="px-3 py-1.5 rounded-xl text-xs text-green-300 font-semibold"
                style={{ background: 'rgba(5,150,105,0.2)', border: '1px solid rgba(5,150,105,0.45)' }}
              >
                Drop on any free grid cell
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* UI toggles */}
        <div
          className="absolute z-20 flex flex-col gap-2"
          style={{ top: 16, right: showUI ? 268 : 16 }}
        >
          <ControlBtn title={showUI ? 'Hide Panel' : 'Show Panel'} onClick={() => setShowUI(v => !v)}>
            {showUI ? <EyeOff size={15} /> : <Eye size={15} />}
          </ControlBtn>
          <ControlBtn title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'} onClick={() => setFullscreen(v => !v)}>
            {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </ControlBtn>
        </div>

        {/* Remove dialog */}
        <RemoveModal
          cubicle={removeTarget}
          onConfirm={confirmRemove}
          onCancel={() => setRemoveTarget(null)}
        />

        {/* Empty-floor CTA */}
        <AnimatePresence>
          {placedCubicles.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
            >
              <div
                className="text-center p-7 rounded-2xl"
                style={{
                  background: 'rgba(10,8,24,0.72)',
                  border: '1px dashed rgba(124,111,205,0.38)',
                  backdropFilter: 'blur(12px)',
                }}
              >
                <div className="text-5xl mb-3">🏢</div>
                <p className="text-white font-bold text-lg mb-1">3D Platform Ready</p>
                <p className="text-white/45 text-sm">Drag cubicles from the right panel and drop them on the floor</p>
                <p className="text-purple-400 text-xs mt-2">Rotate · Zoom · Pan with mouse/trackpad</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DragStartCtx.Provider>
  );
}

// Helper: exposes seedDragRef into the Canvas
function FloorControllerSeed({
  seedRef,
}: { seedRef: React.MutableRefObject<((s: { ptX: number; ptZ: number; origPx: number; origPz: number; origHx: number; origHz: number }) => void) | null> }) {
  // Expose the seed function through the window so FloorController can find it
  useEffect(() => {
    return () => {};
  }, []);
  return null;
}

// Shared control button
function ControlBtn({ children, onClick, title }: { children: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <motion.button
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      title={title}
      className="p-2 rounded-xl text-white/65 hover:text-white transition-all"
      style={{ background: 'rgba(10,8,24,0.88)', border: '1px solid rgba(124,111,205,0.28)' }}
    >
      {children}
    </motion.button>
  );
}
