import { useState } from 'react';
import { api } from '../api.js';

/**
 * View 3 — completion summary and ticket (bolt 044, FR-25, FR-27, FR-32).
 *
 * ⚠️  **Rule 5.** The prototype shows a total of `35.322 kg`, and that figure is
 * arithmetically correct — for the prototype's own invented actuals. It is NOT
 * what this station weighs. Every number here is computed server-side from the
 * confirmed records.
 *
 * Neither Print nor Next batch has a listener in the prototype; both are built
 * from requirements.
 */
export function Completion({
  result,
  onNextBatch,
}: {
  result: Awaited<ReturnType<typeof api.complete>>;
  onNextBatch: () => void;
}): React.JSX.Element {
  const [printState, setPrintState] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function print(): Promise<void> {
    setBusy(true);
    try {
      const outcome = await api.print();
      setPrintState(outcome.state);
    } catch {
      setPrintState('failed');
    } finally {
      setBusy(false);
    }
  }

  const { summary } = result;

  return (
    <section>
      <h1 className="view__title" data-testid="view-complete">3 · Confirm &amp; print</h1>

      <div className="queue">
        {summary.records.map((record) => (
          <div key={record.componentId} className="queue__row">
            <span>{record.componentName}</span>
            <span>
              {record.targetQty} {record.unit}
            </span>
            <span>
              {record.actualQty} {record.unit}
            </span>
            <span>{record.lotId}</span>
            {/* An overridden component is shown as overridden, never as ok. */}
            <span className={record.overridden ? 'queue__refusal' : 'topbar__label'}>
              {record.overridden ? 'OVERRIDDEN' : record.zone.toUpperCase()}
            </span>
          </div>
        ))}
      </div>

      <div className="topbar__context" style={{ marginTop: 24 }}>
        <div className="topbar__field">
          <span className="topbar__label">Total dispensed</span>
          <span className="topbar__value" data-testid="total">{summary.totalDispensedKg} kg</span>
        </div>
        <div className="topbar__field">
          <span className="topbar__label">Result</span>
          <span className="topbar__value">
            {/* DERIVED. An overridden component makes this false. */}
            {summary.allWithinTolerance
              ? 'ALL WITHIN TOLERANCE'
              : `${String(summary.overriddenCount)} OVERRIDDEN`}
          </span>
        </div>
      </div>

      {/*
        Recorded locally and accepted by OrgaTEX are DIFFERENT states. Conflating
        them would hide an unsynced batch from the operator.
      */}
      {result.pendingSync > 0 && (
        <p className="queue__stale">
          Recorded locally. {result.pendingSync} posting
          {result.pendingSync === 1 ? '' : 's'} waiting to reach OrgaTEX.
        </p>
      )}

      <pre
        style={{
          marginTop: 24,
          padding: 16,
          background: 'var(--hmi-panel)',
          border: '1px solid var(--hmi-line)',
          borderRadius: 6,
          fontFamily: 'var(--mono)',
          fontSize: 13,
          overflow: 'auto',
        }}
      >
        {/* The preview IS the print payload — rendered once, server-side. */}
        {result.preview}
      </pre>

      {printState === 'queued' && (
        <p className="queue__stale" data-testid="print-queued">
          Printer unavailable — the ticket is queued. The batch is complete and
          posted regardless.
        </p>
      )}
      {printState === 'printed' && (
        <p className="queue__empty" data-testid="printed">Ticket printed.</p>
      )}

      <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
        <button
          type="button"
          className="btn btn--primary"
          data-testid="print"
          onClick={() => void print()}
          disabled={busy}
        >
          Print ticket
        </button>
        <button type="button" className="btn" onClick={onNextBatch}>
          Next batch
        </button>
      </div>
    </section>
  );
}
