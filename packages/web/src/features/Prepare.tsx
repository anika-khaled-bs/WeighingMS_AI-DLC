import { useState } from 'react';
import { api, ApiError } from '../api.js';

/**
 * Component preparation — the controls that clear the confirmation blockers.
 *
 * FR-07 verification, FR-08 lot, FR-09 container, FR-10 tare.
 *
 * **Found missing during the Step 29 end-to-end run.** The weigh view reported
 * `NOT_VERIFIED · NO_LOT · NO_CONTAINER · NO_TARE` and offered no way to clear
 * any of them — the operator could see what was wrong and had no control that
 * addressed it. A screen that states a problem it cannot let you fix is worse
 * than one that says nothing.
 *
 * Only an end-to-end attempt surfaced it: every unit test passed, because each
 * service was reachable from its own test.
 */
export function Prepare({
  blockers,
  scaleId,
  onChanged,
}: {
  blockers: readonly string[];
  scaleId: string;
  onChanged: () => void;
}): React.JSX.Element | null {
  const [scan, setScan] = useState('');
  const [lot, setLot] = useState('');
  const [container, setContainer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needs = (blocker: string): boolean => blockers.includes(blocker);

  // Nothing outstanding means nothing to show. The panel is a response to a
  // blocker, not permanent furniture competing with the readout.
  if (
    !needs('NOT_VERIFIED') &&
    !needs('NO_LOT') &&
    !needs('NO_CONTAINER') &&
    !needs('NO_TARE')
  ) {
    return null;
  }

  async function run(action: () => Promise<unknown>): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? // The server names what was expected and what arrived. "Not
            // recognised" is useless at a scale.
            describe(caught)
          : 'Action failed',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Prepare component"
      style={{
        margin: '18px 0',
        padding: 16,
        background: 'var(--hmi-panel)',
        border: '1px solid var(--hmi-line)',
        borderRadius: 6,
        display: 'grid',
        gap: 12,
      }}
    >
      {needs('NOT_VERIFIED') && (
        <Row
          label="Scan dyestuff"
          testId="verify"
          value={scan}
          onChange={setScan}
          disabled={busy}
          onSubmit={() => void run(() => api.verify(scan))}
        />
      )}

      {needs('NO_LOT') && (
        <Row
          label="Lot"
          testId="lot"
          value={lot}
          onChange={setLot}
          disabled={busy}
          onSubmit={() => void run(() => api.prepare({ lotId: lot, entry: 'scan' }))}
        />
      )}

      {needs('NO_CONTAINER') && (
        <Row
          label="Container"
          testId="container"
          value={container}
          onChange={setContainer}
          disabled={busy}
          onSubmit={() =>
            void run(() => api.prepare({ containerId: container, entry: 'scan' }))
          }
        />
      )}

      {needs('NO_TARE') && (
        <button
          type="button"
          className="btn"
          data-testid="tare"
          disabled={busy}
          onClick={() => void run(() => api.tare(scaleId, false))}
        >
          Tare {scaleId}
        </button>
      )}

      {error !== null && (
        <div className="login__error" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}

function Row({
  label,
  testId,
  value,
  onChange,
  onSubmit,
  disabled,
}: {
  label: string;
  testId: string;
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  disabled: boolean;
}): React.JSX.Element {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <span className="topbar__label" style={{ width: 120 }}>
        {label}
      </span>
      <input
        className="login__input"
        data-testid={`${testId}-input`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // A scanner sends its payload followed by Enter, so the keyboard path
          // and the button must do the same thing.
          if (e.key === 'Enter') {
            e.preventDefault();
            onSubmit();
          }
        }}
        autoComplete="off"
        style={{ flex: 1 }}
      />
      <button
        type="button"
        className="btn"
        data-testid={`${testId}-submit`}
        disabled={disabled || value.trim().length === 0}
        onClick={onSubmit}
      >
        Accept
      </button>
    </div>
  );
}

function describe(error: ApiError): string {
  const body = error.body as { reason?: string; expected?: string; scanned?: string };
  if (body.reason === 'WRONG_MATERIAL') {
    return `Wrong material — expected ${body.expected ?? '?'}, scanned ${body.scanned ?? '?'}`;
  }
  if (body.reason === 'NOT_A_DYESTUFF') {
    return `That is not a dyestuff label — expected ${body.expected ?? '?'}`;
  }
  if (body.reason === 'WRONG_CONTAINER') return 'Wrong container for this component';
  if (body.reason === 'CONTAINER_IN_USE') return 'That container is already in use';
  return error.code;
}
