import { memo } from 'react';
import type { Zone } from '../api.js';

/**
 * The three-cell readout — bolt 043, FR-15, FR-16, FR-17, NFR-08.
 *
 * The most-watched element in the product. NFR-08 requires legibility at **1.5 m**,
 * which is why the live value is enormous and monospaced — a proportional font
 * makes digits jump as they change.
 *
 * `memo`'d deliberately: at 20 Hz, re-rendering the whole weigh view per sample
 * would spend the render half of the NFR-01 budget on work nobody can see.
 */
export const Readout = memo(function Readout({
  liveQty,
  targetQty,
  remainingQty,
  unit,
  zone,
}: {
  liveQty: string | null;
  targetQty: string;
  remainingQty: string | null;
  unit: string;
  zone: Zone | null;
}): React.JSX.Element {
  const colour =
    zone === 'over'
      ? 'var(--over)'
      : zone === 'ok'
        ? 'var(--ok)'
        : zone === 'near'
          ? 'var(--warn)'
          : 'var(--hmi-ink)';

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 16 }}>
      <Cell label="Weighed now" emphasis>
        {liveQty === null ? (
          /*
            NO LIVE VALUE MEANS NO VALUE.
            The most dangerous failure in the product is a stale number on a large,
            confident readout: the operator trusts it. The server sends null when
            it cannot see a weight, and this shows that rather than the last value.
          */
          <span
            style={{ color: 'var(--over)', fontSize: 40 }}
            data-testid="live-unavailable"
          >
            — — —
          </span>
        ) : (
          <span style={{ color: colour }} data-testid="live-qty" data-zone={zone ?? 'none'}>
            {liveQty} <small style={{ fontSize: '0.4em' }}>{unit}</small>
          </span>
        )}
      </Cell>

      <Cell label="Target">
        {targetQty} <small style={{ fontSize: '0.5em' }}>{unit}</small>
      </Cell>

      <Cell label="Still to weigh">
        {/* Clamped at zero server-side — never a negative "still to weigh". */}
        {remainingQty ?? '—'} <small style={{ fontSize: '0.5em' }}>{unit}</small>
      </Cell>
    </div>
  );
});

function Cell({
  label,
  emphasis,
  children,
}: {
  label: string;
  emphasis?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div
      style={{
        padding: '18px 20px',
        background: 'var(--hmi-panel)',
        border: '1px solid var(--hmi-line)',
        borderRadius: 6,
      }}
    >
      <div className="topbar__label">{label}</div>
      <div
        style={{
          marginTop: 6,
          fontFamily: 'var(--mono)',
          // NFR-08: legible at 1.5 m.
          fontSize: emphasis === true ? 64 : 28,
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1.1,
        }}
      >
        {children}
      </div>
    </div>
  );
}
