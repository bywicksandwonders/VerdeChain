import React from 'react';

/**
 * Clean 7-leaflet cannabis leaf path centered around (0, 0) in a -10..10 coordinate space.
 */
export const POT_LEAF_PATH =
  'M 0 -9.6 ' +
  'C 1.2 -6.8 1.5 -3.6 0.65 -0.2 ' +
  'C 2.2 -3.4 4.8 -5.4 6.9 -6.1 ' +
  'C 5.6 -3.3 3.7 -0.9 1.15 1.15 ' +
  'C 4.1 -0.1 7.2 0.2 9.4 1.35 ' +
  'C 6.9 2.75 4.0 3.0 1.2 2.4 ' +
  'C 3.1 3.3 4.8 4.9 5.6 6.7 ' +
  'C 3.6 6.1 1.7 5.0 0.55 3.6 ' +
  'L 0.45 8.6 L -0.45 8.6 L -0.55 3.6 ' +
  'C -1.7 5.0 -3.6 6.1 -5.6 6.7 ' +
  'C -4.8 4.9 -3.1 3.3 -1.2 2.4 ' +
  'C -4.0 3.0 -6.9 2.75 -9.4 1.35 ' +
  'C -7.2 0.2 -4.1 -0.1 -1.15 1.15 ' +
  'C -3.7 -0.9 -5.6 -3.3 -6.9 -6.1 ' +
  'C -4.8 -5.4 -2.2 -3.4 -0.65 -0.2 ' +
  'C -1.5 -3.6 -1.2 -6.8 0 -9.6 Z';

interface PotLeafGlyphProps {
  x: number;
  y: number;
  scale?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

export const PotLeafGlyph: React.FC<PotLeafGlyphProps> = ({
  x,
  y,
  scale = 0.85,
  fill = '#4ade80',
  stroke = '#052e16',
  strokeWidth = 0.85,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <path
      d={POT_LEAF_PATH}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </g>
);

export const PotLeafIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="-11 -11 22 21"
    className={className}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d={POT_LEAF_PATH} />
  </svg>
);
