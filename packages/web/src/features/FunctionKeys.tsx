import { useEffect } from 'react';

/**
 * The function-key row — bolt 045, FR-35, NFR-07.
 *
 * **The prototype has labels only — there is no `keydown` listener anywhere in
 * the file** (Finding 3.1). This behaviour is entirely new.
 *
 * ⚠️  Each key invokes the **same handler** as its button, so both paths meet the
 * same server-side authorisation. If the guard lived in the button handler, the
 * key path would ship unguarded — which is the likeliest route to an unguarded
 * action in a product with two input methods.
 */
export function FunctionKeys({
  confirmable,
  scaleId,
  onConfirm,
  onRetare,
  onQuit,
  onOverride,
}: {
  confirmable: boolean;
  scaleId: string;
  onConfirm: () => void;
  onRetare: () => void;
  onQuit: () => void;
  onOverride: () => void;
}): React.JSX.Element {
  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      // A held key must fire ONCE. A repeating confirm would be dangerous.
      if (event.repeat) return;
      switch (event.key) {
        case 'F1':
          event.preventDefault();
          if (confirmable) onConfirm();
          break;
        case 'F2':
          event.preventDefault();
          onRetare();
          break;
        case 'F3':
          event.preventDefault();
          onQuit();
          break;
        case 'F4':
          event.preventDefault();
          onOverride();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
    };
  }, [confirmable, onConfirm, onRetare, onQuit, onOverride]);

  return (
    <div style={{ display: 'flex', gap: 12, marginTop: 20 }} role="group" aria-label="Actions">
      <button
        type="button"
        className="btn btn--ok"
        data-testid="confirm"
        // A convenience only. The server refuses an out-of-tolerance confirmation
        // whether or not this button was offered (boundary B5).
        disabled={!confirmable}
        onClick={onConfirm}
        style={{ flex: 2 }}
      >
        F1 · OK
      </button>
      <button
        type="button"
        className="btn"
        data-testid="retare"
        onClick={onRetare}
        style={{ flex: 1 }}
      >
        F2 · Re-tare <span className="topbar__label">{scaleId}</span>
      </button>
      {/* Quit is NOT re-tare. The prototype binds both to one reset() and so
          cannot distinguish them; re-tare keeps the component, quit abandons it. */}
      <button
        type="button"
        className="btn"
        data-testid="quit"
        onClick={onQuit}
        style={{ flex: 1 }}
      >
        F3 · Quit
      </button>
      <button
        type="button"
        className="btn btn--warn"
        data-testid="override"
        onClick={onOverride}
        style={{ flex: 1 }}
      >
        F4 · Override
      </button>
    </div>
  );
}
