import { memo } from 'react';
import type { Zone } from '../api.js';

/**
 * The progress bar with its tolerance band — bolt 043, FR-19.
 *
 * ⚠️  **THE AXIS MAXIMUM IS A PRESENTATION PARAMETER, NOT SCALE CAPACITY.**
 *
 * Finding 10.5, and the single most consequential detail in this component. On a
 * 3 kg capacity axis, Yellow RGB's ±0.5 g band would span **0.03% of the bar** and
 * disappear entirely — the operator would see a flat colour with no visible target.
 * The server supplies `axisMax` per component for exactly this reason.
 *
 * The zone arrives decided. This component draws; it does not judge.
 */
export const ToleranceBar = memo(function ToleranceBar({
  liveQty,
  bandMinQty,
  bandMaxQty,
  targetQty,
  axisMax,
  zone,
}: {
  liveQty: string | null;
  bandMinQty: string;
  bandMaxQty: string;
  targetQty: string;
  axisMax: string;
  zone: Zone | null;
}): React.JSX.Element {
  // Geometry only. These are percentages of a drawn bar, not quantities — the
  // NFR-16 prohibition is on *quantities*, and `coding-standards.md` is explicit
  // that pixel values and ratios are ordinary numbers.
  const axis = Number.parseFloat(axisMax);
  const pct = (value: string): number =>
    axis > 0 ? Math.min(100, Math.max(0, (Number.parseFloat(value) / axis) * 100)) : 0;

  const bandLeft = pct(bandMinQty);
  const bandWidth = Math.max(pct(bandMaxQty) - bandLeft, 0.8);
  const targetLeft = pct(targetQty);
  const fill = liveQty === null ? 0 : pct(liveQty);
  const overAxis = liveQty !== null && Number.parseFloat(liveQty) > axis;

  return (
    <div style={{ margin: '20px 0' }}>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={axis}
        aria-valuenow={liveQty === null ? undefined : Number.parseFloat(liveQty)}
        aria-label="Weight against tolerance band"
        style={{
          position: 'relative',
          height: 56,
          background: 'var(--hmi-panel)',
          border: '1px solid var(--hmi-line)',
          borderRadius: 6,
          overflow: 'hidden',
        }}
      >
        {/* The acceptable band. Drawn first so the fill sits over it. */}
        <div
          style={{
            position: 'absolute',
            left: `${String(bandLeft)}%`,
            width: `${String(bandWidth)}%`,
            top: 0,
            bottom: 0,
            // Never the first thing dropped responsively: without a visible band
            // the bar tells the operator nothing.
            background: 'color-mix(in srgb, var(--ok) 26%, transparent)',
            borderLeft: '1px solid var(--ok)',
            borderRight: '1px solid var(--ok)',
          }}
        />

        {/* The target line. */}
        <div
          style={{
            position: 'absolute',
            left: `${String(targetLeft)}%`,
            top: 0,
            bottom: 0,
            width: 2,
            background: 'var(--hmi-ink)',
          }}
        />

        {/* The live fill, coloured by the SERVER'S zone. */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${String(fill)}%`,
            background:
              zone === 'over'
                ? 'color-mix(in srgb, var(--over) 65%, transparent)'
                : zone === 'ok'
                  ? 'color-mix(in srgb, var(--ok) 55%, transparent)'
                  : zone === 'near'
                    ? 'color-mix(in srgb, var(--warn) 50%, transparent)'
                    : 'color-mix(in srgb, var(--steel) 45%, transparent)',
          }}
        />

        {/* Beyond the axis: indicated explicitly rather than silently clamped. */}
        {overAxis && (
          <div
            style={{
              position: 'absolute',
              right: 4,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--over)',
              fontFamily: 'var(--mono)',
              fontWeight: 700,
            }}
          >
            ▶
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 6,
          color: 'var(--hmi-dim)',
          fontFamily: 'var(--mono)',
          fontSize: 12,
        }}
      >
        <span>0</span>
        <span>
          {bandMinQty} … {bandMaxQty}
        </span>
        <span>{axisMax}</span>
      </div>
    </div>
  );
});
