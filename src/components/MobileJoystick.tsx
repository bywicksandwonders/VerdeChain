import React, { useCallback, useRef, useState } from 'react';

interface MobileJoystickProps {
  onMove: (vx: number, vz: number) => void;
  onSprintChange?: (sprinting: boolean) => void;
}

export const MobileJoystick: React.FC<MobileJoystickProps> = ({
  onMove,
  onSprintChange,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const maxRadius = 38;

  const updateFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius && dist > 0) {
        const scale = maxRadius / dist;
        dx *= scale;
        dy *= scale;
      }

      const normMag = Math.min(1, dist / maxRadius);
      const deadzone = 0.08;
      let nx = 0;
      let nz = 0;
      if (normMag >= deadzone && dist > 0) {
        const rescaled = (normMag - deadzone) / (1 - deadzone);
        // Progressive curve: gentle fine-control near center, full speed cleanly near rim
        const curved = rescaled * (0.45 + 0.55 * rescaled);
        nx = (dx / dist) * curved;
        nz = (dy / dist) * curved;
      }
      const isSprint = normMag >= 0.85;

      setKnobOffset({ x: dx, y: dy });
      setSprinting(isSprint);
      onMove(nx, nz);
      onSprintChange?.(isSprint);
    },
    [onMove, onSprintChange]
  );

  const releaseStick = useCallback(() => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setSprinting(false);
    onMove(0, 0);
    onSprintChange?.(false);
  }, [onMove, onSprintChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    updateFromPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateFromPoint(e.clientX, e.clientY);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    releaseStick();
  };

  const isActive = pointerIdRef.current !== null;

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Movement Analog Stick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onLostPointerCapture={releaseStick}
      className={`touch-game-surface relative w-28 h-28 rounded-full border-2 flex items-center justify-center shadow-xl transition-colors ${
        sprinting
          ? 'border-amber-400/85 bg-[#111824]/80'
          : isActive
          ? 'border-emerald-400/85 bg-[#10141c]/80'
          : 'border-slate-600/75 bg-[#10141c]/65'
      }`}
    >
      {/* Subtle cross axes */}
      <div className="absolute inset-3 rounded-full border border-slate-700/60 pointer-events-none" />
      <span className="absolute top-1.5 text-[9px] font-mono text-slate-400/80 pointer-events-none">
        {sprinting ? 'RUN' : '▲'}
      </span>
      <span className="absolute bottom-1.5 text-[9px] font-mono text-slate-500/75 pointer-events-none">
        ▼
      </span>
      <span className="absolute left-2 text-[9px] font-mono text-slate-500/75 pointer-events-none">
        ◀
      </span>
      <span className="absolute right-2 text-[9px] font-mono text-slate-500/75 pointer-events-none">
        ▶
      </span>

      {/* Analog Thumb Nub */}
      <div
        className={`w-12 h-12 rounded-full border shadow-lg pointer-events-none transition-colors ${
          sprinting
            ? 'bg-amber-500/90 border-amber-200'
            : isActive
            ? 'bg-emerald-500/90 border-emerald-200'
            : 'bg-slate-700/90 border-slate-400/60'
        }`}
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
      />
    </div>
  );
};
