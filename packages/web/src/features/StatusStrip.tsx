import type { StatusView } from '../api.js';

/**
 * The persistent status strip — bolt 039, FR-34.
 *
 * **The station's honesty surface.** Every failure requirement (FR-30 … FR-33)
 * shows up here, and the operator must be able to tell a working station from one
 * quietly running on yesterday's recipes.
 */
export function StatusStrip({ status }: { status: StatusView | null }): React.JSX.Element {
  if (status === null) {
    // A failed poll must FAIL VISIBLY. A blank strip looks like all-healthy,
    // which is the opposite of the truth.
    return (
      <footer className="strip">
        <span className="strip__item">
          <span className="strip__dot strip__dot--bad" />
          Station status unavailable
        </span>
      </footer>
    );
  }

  return (
    <footer className="strip">
      <Item
        label="OrgaTEX"
        tone={
          status.orgatex.link === 'connected'
            ? 'ok'
            : status.orgatex.link === 'degraded'
              ? 'degraded'
              : 'bad'
        }
        // Cache age is shown ALONGSIDE the link state. "Connected" and "serving
        // three-day-old recipes" are different states (DR-03).
        detail={formatAge(status.orgatex.cacheAgeMs)}
      />

      <Item
        label={status.scale.label}
        tone={
          status.scale.link !== 'connected'
            ? 'bad'
            : status.scale.inCalibration
              ? 'ok'
              : 'degraded'
        }
        detail={status.scale.inCalibration ? undefined : 'out of calibration'}
      />

      <Item
        label="Scanner"
        tone={status.scanner.link === 'available' ? 'ok' : 'bad'}
        // D-12: when the scanner is down, manual credential entry becomes
        // available. Saying so is part of being honest about the degradation.
        detail={status.scanner.manualEntryPermitted ? 'manual entry enabled' : undefined}
      />

      <Item
        label="Printer"
        tone={status.printer.connected ? 'ok' : 'bad'}
        detail={status.printer.queued > 0 ? `${String(status.printer.queued)} queued` : undefined}
      />

      {status.orgatex.pendingSyncCount > 0 && (
        <Item
          label="Pending sync"
          tone="degraded"
          // The operator must never believe work is in the MES when it is sitting
          // in a queue.
          detail={String(status.orgatex.pendingSyncCount)}
        />
      )}

      <span className="strip__item strip__spacer">
        {new Date(status.stationTime).toLocaleTimeString()}
      </span>
    </footer>
  );
}

function Item({
  label,
  tone,
  detail,
}: {
  label: string;
  tone: 'ok' | 'degraded' | 'bad';
  detail?: string | undefined;
}): React.JSX.Element {
  return (
    <span className="strip__item">
      <span className={`strip__dot strip__dot--${tone}`} />
      {label}
      {detail !== undefined && <span className="topbar__label">{detail}</span>}
    </span>
  );
}

function formatAge(ms: number | null | undefined): string | undefined {
  // `undefined` as well as `null`. The server normalises to null at the route
  // boundary, but a field that is simply absent — an older build, a partial
  // payload — must not fall through to `Math.floor(undefined / 1000)`, which
  // yields NaN and renders as the memorable "NaNd ago".
  if (ms === null || ms === undefined) return 'never contacted';
  if (!Number.isFinite(ms)) return undefined;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${String(seconds)}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${String(minutes)}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${String(hours)}h ago` : `${String(Math.floor(hours / 24))}d ago`;
}
