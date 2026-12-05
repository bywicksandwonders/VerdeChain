import React from 'react';

/**
 * Bold tactical handgun silhouette centered in -12..12 SVG coordinate space
 * with explicit barrel, slide serration, trigger guard, and angled grip.
 */
export const ARMS_PISTOL_BODY_PATH =
  'M -6.2 -3.3 L 5.8 -3.3 L 6.3 -2.6 L 6.3 -0.5 L 1.7 -0.5 L 1.4 1.65 L -0.45 1.65 L -0.7 0.25 L -1.85 0.25 L -2.95 4.65 L -5.55 4.2 L -4.15 0.15 L -6.2 0.15 Z';

export const ARMS_PISTOL_TRIGGER_PATH =
  'M -0.8 0.1 L 1.15 0.1 L 0.95 1.35 L -0.55 1.35 Z';

export const ARMS_PISTOL_SLIDE_ACCENT_PATH =
  'M -5.8 -3.05 L 5.5 -3.05 L 5.5 -2.2 L -5.8 -2.2 Z';

interface ArmsCrosshairGlyphProps {
  x: number;
  y: number;
  scale?: number;
  selected?: boolean;
}

export const ArmsCrosshairGlyph: React.FC<ArmsCrosshairGlyphProps> = ({
  x,
  y,
  scale = 1,
  selected = false,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    {/* Outer Crimson-Amber Tactical Reticle Halo */}
    <circle
      cx={0}
      cy={0}
      r={11.4}
      fill="#dc2626"
      fillOpacity={0.22}
      stroke={selected ? '#ffffff' : '#fbbf24'}
      strokeOpacity={selected ? 0.95 : 0.72}
      strokeWidth={selected ? 1.8 : 1.05}
    />
    {/* Core Obsidian-Crimson Badge */}
    <circle
      cx={0}
      cy={0}
      r={9.6}
      fill="#1b0709"
      stroke="#ef4444"
      strokeWidth={1.6}
    />
    {/* Inner Precision Amber Reticle Ring */}
    <circle
      cx={0}
      cy={0}
      r={7.5}
      fill="none"
      stroke="#f59e0b"
      strokeOpacity={0.62}
      strokeWidth={0.75}
    />
    {/* Four Crisp Cardinal Crosshair Ticks */}
    <line x1={0} y1={-12.6} x2={0} y2={-7.8} stroke="#fbbf24" strokeWidth={1.45} strokeLinecap="round" />
    <line x1={0} y1={7.8} x2={0} y2={12.6} stroke="#fbbf24" strokeWidth={1.45} strokeLinecap="round" />
    <line x1={-12.6} y1={0} x2={-7.8} y2={0} stroke="#fbbf24" strokeWidth={1.45} strokeLinecap="round" />
    <line x1={7.8} y1={0} x2={12.6} y2={0} stroke="#fbbf24" strokeWidth={1.45} strokeLinecap="round" />
    {/* High-Contrast Handgun Silhouette */}
    <path
      d={ARMS_PISTOL_BODY_PATH}
      fill="#fef3c7"
      stroke="#090d16"
      strokeWidth={0.7}
      strokeLinejoin="round"
    />
    <path d={ARMS_PISTOL_SLIDE_ACCENT_PATH} fill="#f59e0b" />
    <path d={ARMS_PISTOL_TRIGGER_PATH} fill="#1b0709" />
  </g>
);

export const ArmsBadgeIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="-13 -13 26 26" className={className} aria-hidden="true">
    <ArmsCrosshairGlyph x={0} y={0} scale={1} />
  </svg>
);
