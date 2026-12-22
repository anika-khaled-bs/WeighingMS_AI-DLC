import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, subscribeWeight, type ActiveView, type WeightFrame } from '../api.js';
import { ComponentRail } from './ComponentRail.js';
import { Readout } from './Readout.js';
import { ToleranceBar } from './ToleranceBar.js';
import { FunctionKeys } from './FunctionKeys.js';
import { Prepare } from './Prepare.js';

/**
 * View 2 — weigh (bolts 042-045, FR-06, FR-15…FR-24, FR-35).
 *
 * The centrepiece of the product. The operator pours against this screen.
 *
 * ⚠️  **No tolerance logic lives here.** The zone arrives decided on every frame.
 * Recomputing it in the browser would duplicate the core safety rule in the least
 * trustworthy place, and the Confirm button's enabled state is a convenience —
 * the server refuses an out-of-tolerance confirmation regardless (boundary B5).
 */

/** Rolling window for the render-lag measurement. ~10 s at 20 Hz. */
const LAG_WINDOW = 200;
const LAG_REPORT_EVERY = 20;

const BLOCKER_TEXT: Readonly<Record<string, string>> = {
  NOT_VERIFIED: 'Scan the dyestuff to verify it',
  NO_LOT: 'Capture the lot',
  NO_CONTAINER: 'Identify the container',
  NO_TARE: 'Tare the scale',
  SCALE_DISCONNECTED: 'Scale not responding',
  SCALE_UNCALIBRATED: 'Scale out of calibration — call a technician',
  SCALE_UNSTABLE: 'Wait for the reading to settle',
  SCALE_OVER_RANGE: 'Load exceeds scale capacity',
  OUT_OF_TOLERANCE: 'Outside tolerance',
  ALREADY_CONFIRMED: 'Already confirmed',
  NO_ACTIVE_COMPONENT: 'No component active',
};

export function Weigh({
  active,
  onChanged,
  onBatchComplete,
}: {
  active: ActiveView;
  onChanged: () => void;
  onBatchComplete: () => void;
}): React.JSX.Element {
  const [frame, setFrame] = useState<WeightFrame | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Render-lag samples for the NFR-01 measurement.
   *
   * Bounded: an unbounded array would grow for the length of a batch and leak.
   * Reported through `renderLagP95` so the figure is observable at Step 28 —
   * collecting samples nobody reads would be dead code pretending to be a
   * measurement.
   */
  const lagSamples = useRef<number[]>([]);
  const [renderLagP95, setRenderLagP95] = useState<number | null>(null);

  const view = active.view;
  const componentId = view?.componentId;

  useEffect(() => {
    if (componentId === undefined) return;
    lagSamples.current = [];
    // SSE, not polling — the sampling interval alone spends half the NFR-01
    // budget (ADR-4).
    return subscribeWeight((next, renderLagMs) => {
      const samples = lagSamples.current;
      samples.push(renderLagMs);
      if (samples.length > LAG_WINDOW) samples.shift();
      // Recomputed on a cadence rather than per sample: at 20 Hz, sorting on
      // every frame would itself spend the budget being measured.
      if (samples.length % LAG_REPORT_EVERY === 0) {
        const sorted = [...samples].sort((a, b) => a - b);
        setRenderLagP95(sorted[Math.floor(sorted.length * 0.95)] ?? null);
      }
      setFrame(next);
    });
  }, [componentId]);

  const act = useCallback(
    async (action: () => Promise<unknown>): Promise<void> => {
      setBusy(true);
      setError(null);
      try {
        await action();
        onChanged();
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.code : 'Action failed');
      } finally {
        setBusy(false);
      }
    },
    [onChanged],
  );

  const confirm = useCallback(async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const result = (await api.confirm()) as { batchComplete?: boolean };
      if (result.batchComplete === true) {
        onBatchComplete();
      } else {
        onChanged();
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'NOT_CONFIRMABLE') {
        const blockers = (caught.body as { blockers?: string[] }).blockers ?? [];
        setError(blockers.map((b) => BLOCKER_TEXT[b] ?? b).join(' · '));
      } else {
        setError('Confirmation refused');
      }
    } finally {
      setBusy(false);
    }
  }, [onBatchComplete, onChanged]);

  if (view === null) {
    return (
      <section>
        <h1 className="view__title">2 · Weigh</h1>
        <p className="queue__empty">All components confirmed.</p>
        <button type="button" className="btn btn--primary" onClick={onBatchComplete}>
          Complete batch
        </button>
      </section>
    );
  }

  // The live frame supersedes the snapshot ENTIRELY once one has arrived.
  //
  // `frame?.liveQty ?? view.liveQty` was wrong and was caught by the Step 28
  // dead-scale test: when the frame reports null the `??` fell back to the stale
  // snapshot value, so a dead scale still showed a number. Null from the stream
  // is an answer, not an absence.
  const hasFrame = frame !== null;
  const liveQty = hasFrame ? frame.liveQty : view.liveQty;
  const zone = hasFrame ? frame.zone : view.zone;
  const remainingQty = hasFrame ? frame.remainingQty : view.remainingQty;
  const blockers = hasFrame ? frame.blockers : view.blockers;
  const confirmable = blockers.length === 0;

  return (
    <section>
      <h1 className="view__title" data-testid="view-weigh">2 · Weigh</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 24 }}>
        <ComponentRail
          components={active.components ?? []}
          progress={active.progress}
          records={active.records ?? []}
        />

        <div>
          <ComponentHeader view={view} />

          <Readout
            liveQty={liveQty}
            targetQty={view.targetQty}
            remainingQty={remainingQty}
            unit={view.unit}
            zone={zone}
          />

          <ToleranceBar
            liveQty={liveQty}
            bandMinQty={view.bandMinQty}
            bandMaxQty={view.bandMaxQty}
            targetQty={view.targetQty}
            axisMax={view.axisMax}
            zone={zone}
          />

          {/* The surplus panel is driven by the server, never by static markup. */}
          {(hasFrame ? frame.overDose : view.overDose) && (
            <div className="login__error" role="status">
              <strong>Over tolerance.</strong> Surplus{' '}
              {hasFrame ? frame.surplusQty : view.surplusQty} {view.unit}.
            </div>
          )}

          {/*
            NFR-01, made observable. The server stamps `sentAt`; this is the
            browser-side half measured against it. ADR-4 records that the
            transport half is already p95 <= 100 ms, so the pair is the
            end-to-end figure Step 28 needs.
          */}
          {renderLagP95 !== null && (
            <p className="topbar__label" data-testid="render-lag">
              render lag p95 {renderLagP95} ms · transport {frame?.transportLagMs ?? 0} ms
            </p>
          )}

          <Prepare blockers={blockers} scaleId={view.scaleId} onChanged={onChanged} />

          {blockers.length > 0 && (
            <p className="queue__stale" data-testid="blockers">
              {blockers.map((b) => BLOCKER_TEXT[b] ?? b).join(' · ')}
            </p>
          )}

          {error !== null && (
            <div className="login__error" role="alert">
              {error}
            </div>
          )}

          <FunctionKeys
            confirmable={confirmable && !busy}
            scaleId={view.scaleId}
            onConfirm={() => void confirm()}
            onRetare={() => void act(() => api.tare(view.scaleId, true))}
            onQuit={() => void act(() => api.quit())}
            onOverride={() => setError('Supervisor override requires badge and PIN at the station')}
          />
        </div>
      </div>
    </section>
  );
}

const ComponentHeader = memo(function ComponentHeader({
  view,
}: {
  view: NonNullable<ActiveView['view']>;
}): React.JSX.Element {
  return (
    <div className="topbar__context" style={{ marginBottom: 18 }}>
      <div className="topbar__field">
        <span className="topbar__label">Component</span>
        <span className="topbar__value">
          <span
            style={{
              display: 'inline-block',
              width: 14,
              height: 14,
              marginRight: 8,
              borderRadius: 3,
              // Colour comes from master data, not a CSS constant — hard-coding
              // it would be a Rule 5 violation disguised as styling.
              background: view.colour,
            }}
          />
          {view.name}
        </span>
      </div>
      <div className="topbar__field">
        <span className="topbar__label">Code</span>
        <span className="topbar__value">{view.code}</span>
      </div>
      <div className="topbar__field">
        <span className="topbar__label">Lot</span>
        <span className="topbar__value">{view.lotId ?? '—'}</span>
      </div>
      <div className="topbar__field">
        <span className="topbar__label">Container</span>
        <span className="topbar__value">{view.containerId ?? '—'}</span>
      </div>
      <div className="topbar__field">
        <span className="topbar__label">Scale</span>
        <span className="topbar__value">{view.scaleId}</span>
      </div>
    </div>
  );
});
