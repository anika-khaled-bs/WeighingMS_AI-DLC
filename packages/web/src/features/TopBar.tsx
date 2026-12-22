import type { ActiveView, Session } from '../api.js';

/**
 * The persistent top bar — bolt 039, FR-04.
 *
 * The operator's standing answer to "what am I doing?". It must never be empty or
 * stale while a batch is active: weighing the right recipe for the wrong machine
 * is the error this display prevents.
 */
export function TopBar({
  context,
  session,
  onLogout,
}: {
  context: ActiveView['context'];
  session: Session | null;
  onLogout: () => void;
}): React.JSX.Element {
  return (
    <header className="topbar">
      <div className="topbar__context">
        {context === null ? (
          // An explicit empty state, not a blank space.
          <span className="topbar__empty">No batch selected</span>
        ) : (
          <>
            <Field label="Batch" value={context.batchId} />
            <Field label="Order" value={context.orderId} />
            <Field label="Machine" value={context.machine} />
            <Field label="Shade" value={context.shade} />
          </>
        )}
      </div>

      {/*
        ADR-3's recorded risk, surfaced. A batch withdrawn upstream mid-weighing
        is reported rather than vanishing from under the operator — the work
        already done is real.
      */}
      {context?.upstreamMissing === true && (
        <span className="topbar__warning" role="alert">
          Batch no longer listed by OrgaTEX
        </span>
      )}

      {session !== null && (
        <div className="topbar__operator">
          <span>{session.displayName}</span>
          <span className="topbar__label">{session.role}</span>
          <button type="button" className="btn" onClick={onLogout}>
            Log out
          </button>
        </div>
      )}
    </header>
  );
}

function Field({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="topbar__field">
      <span className="topbar__label">{label}</span>
      <span className="topbar__value">{value}</span>
    </div>
  );
}
