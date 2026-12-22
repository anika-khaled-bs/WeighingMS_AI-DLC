import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type QueueView } from '../api.js';

/**
 * View 1 — the batch queue (bolt 041, FR-01, FR-02, FR-03).
 *
 * ⚠️  **RULE 5: every row arrives over HTTP.** There is no `const batches = [...]`
 * anywhere in this package. `docs/evidence/STEP-19-network.txt` is the captured evidence.
 *
 * In the prototype this list is **unwired markup** — no row has a click handler
 * (Finding 2.1) — so all interaction here is new, built from requirements.
 */

/** Refusal reasons translated at the UI. The server sends typed values (NFR-11). */
const REFUSAL_TEXT: Readonly<Record<string, string>> = {
  NOT_RELEASED: 'Not released by OrgaTEX',
  ALREADY_COMPLETE: 'Already complete',
  ANOTHER_BATCH_ACTIVE: 'Another batch is open',
  NO_RECIPE: 'Recipe not available',
  UNKNOWN_BATCH: 'Unknown batch',
  BATCH_IN_PROGRESS_ELSEWHERE: 'In progress at another station',
};

export function BatchQueue({ onSelected }: { onSelected: () => void }): React.JSX.Element {
  const [queue, setQueue] = useState<QueueView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setQueue(await api.queue());
    } catch {
      setError('Could not load the batch queue.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function select(batchId: string): Promise<void> {
    setError(null);
    try {
      // Touch and scan converge on one server operation; only the recorded input
      // method differs.
      await api.selectBatch(batchId, 'touch');
      onSelected();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? (REFUSAL_TEXT[caught.code] ?? caught.code)
          : 'Selection failed.',
      );
      // Re-check: the status may have changed upstream since the render.
      await load();
    }
  }

  return (
    <section>
      <h1 className="view__title" data-testid="view-queue">1 · Select batch</h1>

      {queue !== null && queue.servedFromCache && (
        <p className="queue__stale">
          OrgaTEX unreachable — showing cached data
          {queue.ageMs !== null && ` from ${formatAge(queue.ageMs)}`}.
        </p>
      )}

      {error !== null && (
        <div className="login__error" role="alert">
          {error}
        </div>
      )}

      <div className="queue">
        {queue?.entries.length === 0 && (
          <p className="queue__empty">No batches in the queue.</p>
        )}

        {queue?.entries.map((entry) => (
          <button
            key={entry.batchId}
            type="button"
            className="queue__row"
            data-testid={`batch-${entry.batchId}`}
            // A refused row is visibly refused BEFORE it is touched. Discovering
            // it by touching is a poor interaction at a machine.
            disabled={!entry.selectable}
            onClick={() => void select(entry.batchId)}
          >
            <span>{entry.batchId}</span>
            <span>{entry.orderId}</span>
            <span>{entry.machine}</span>
            <span>{entry.shade}</span>
            <span className={entry.selectable ? 'topbar__label' : 'queue__refusal'}>
              {entry.selectable
                ? entry.status
                : (REFUSAL_TEXT[entry.refusalReason ?? ''] ?? entry.status)}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function formatAge(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'moments ago';
  if (minutes < 60) return `${String(minutes)} minutes ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24
    ? `${String(hours)} hours ago`
    : `${String(Math.floor(hours / 24))} days ago`;
}
