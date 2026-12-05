"use client";

/**
 * The plan's progress as a small orbit: a copper arc that draws itself to the
 * plan's completion, a dashed outer orbit turning slowly, and the Polaris
 * compass at the centre. The whole object tilts toward the pointer in 3D.
 *
 * Motion is decorative, so it all stops for reduced motion: the arc renders
 * at its final length and nothing turns or tilts.
 */

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { PointerEvent } from "react";

export function PlanOrbit({ percent, size = 88 }: { percent: number; size?: number }) {
  const reduce = useReducedMotion();
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 34;
  const circumference = 2 * Math.PI * r;

  // Pointer tilt, eased with a spring so it settles instead of snapping.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-16, 16]), { stiffness: 160, damping: 18 });
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [14, -14]), { stiffness: 160, damping: 18 });

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (reduce) return;
    const box = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - box.left) / box.width - 0.5);
    py.set((e.clientY - box.top) / box.height - 0.5);
  }
  function onLeave() { px.set(0); py.set(0); }

  return (
    <div
      className="relative shrink-0 [perspective:520px]"
      style={{ width: size, height: size }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      role="img"
      aria-label={`Plan ${value}% complete`}
    >
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        style={reduce ? undefined : { rotateX, rotateY }}
      >
        {/* Soft glow plate, pushed back in depth */}
        <div
          aria-hidden
          className="absolute inset-[10%] rounded-full bg-[radial-gradient(circle_at_35%_30%,rgba(217,154,99,0.35),rgba(139,94,60,0.08)_60%,transparent_72%)]"
          style={{ transform: "translateZ(-18px)" }}
        />
        <svg viewBox="0 0 88 88" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {/* Outer orbit, turning slowly */}
          <motion.g
            style={{ originX: "44px", originY: "44px" }}
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
          >
            <circle cx="44" cy="44" r="42" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="1.5 5" className="text-polaris-500/45 dark:text-polaris-300/40" />
            <circle cx="86" cy="44" r="2.1" className="fill-polaris-500 dark:fill-polaris-300" />
          </motion.g>
          {/* Track and progress arc */}
          <circle cx="44" cy="44" r={r} fill="none" strokeWidth="4" className="stroke-polaris-500/15 dark:stroke-white/[0.08]" />
          <motion.circle
            cx="44" cy="44" r={r} fill="none" strokeWidth="4" strokeLinecap="round"
            stroke="url(#orbitArc)"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: reduce ? circumference * (1 - value / 100) : circumference }}
            animate={{ strokeDashoffset: circumference * (1 - Math.max(value, 0.5) / 100) }}
            transition={{ duration: reduce ? 0 : 1.4, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
            transform="rotate(-90 44 44)"
          />
          <defs>
            <linearGradient id="orbitArc" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e2a771" />
              <stop offset="100%" stopColor="#8b5e3c" />
            </linearGradient>
          </defs>
        </svg>
        {/* Centre: the number, raised toward the viewer */}
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ transform: "translateZ(14px)" }}>
          <span className="font-serif text-[22px] font-bold leading-none tracking-[-0.02em] text-ink tabular-nums">
            {value}<span className="text-[12px] font-semibold text-ink-dim">%</span>
          </span>
          <span className="mt-1 text-[10px] font-medium text-ink-muted">grown</span>
        </div>
      </motion.div>
    </div>
  );
}
