import { useCallback, useEffect, useState } from 'react';
import {
  api,
  ApiError,
  type ActiveView,
  type Session,
  type StatusView,
} from './api.js';
import { TopBar } from './features/TopBar.js';
import { StatusStrip } from './features/StatusStrip.js';
import { Login } from './features/Login.js';
import { BatchQueue } from './features/BatchQueue.js';
import { Weigh } from './features/Weigh.js';
import { Completion } from './features/Completion.js';

/**
 * The station shell — bolt 039.
 *
 * Holds no business rule. Every decision it renders was made by the server
 * (boundary B5), and every value it shows arrived over HTTP (Rule 5).
 *
 * Which view is shown is derived from server state rather than stored: no
 * session means login, no active batch means the queue, a complete batch means
 * the summary. Derived rather than stored means a restart lands the operator
 * back where they were (NFR-06) with no state to get out of step.
 */

/** How often the status strip refreshes. FR-34 requires surfacing within 5 s. */
const STATUS_POLL_MS = 3_000;

export function Station(): React.JSX.Element {
  const [session, setSession] = useState<Session | null>(null);
  const [active, setActive] = useState<ActiveView | null>(null);
  const [status, setStatus] = useState<StatusView | null>(null);
  const [completed, setCompleted] = useState<Awaited<
    ReturnType<typeof api.complete>
  > | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const result = await api.session();
      setSession(result.session);
    } catch {
      setSession(null);
    }
  }, []);

  const refreshActive = useCallback(async () => {
    try {
      setActive(await api.active());
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setSession(null);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
    void refreshActive();
  }, [refreshSession, refreshActive]);

  // The strip polls the station; the station does not poll the devices on every
  // render. One projection, served from cached health.
  useEffect(() => {
    let cancelled = false;
    const tick = async (): Promise<void> => {
      try {
        const next = await api.status();
        if (!cancelled) setStatus(next);
      } catch {
        // A failed status poll must not blank the strip — a blank strip looks
        // like all-healthy, which is the opposite of the truth.
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), STATUS_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const onLoggedIn = useCallback(
    (next: Session) => {
      setSession(next);
      void refreshActive();
    },
    [refreshActive],
  );

  const onLogout = useCallback(async () => {
    await api.logout();
    setSession(null);
    setActive(null);
    setCompleted(null);
  }, []);

  const onBatchComplete = useCallback(async () => {
    try {
      setCompleted(await api.complete());
    } catch (error) {
      setFatal(error instanceof ApiError ? error.code : 'COMPLETE_FAILED');
    }
  }, []);

  const onNextBatch = useCallback(async () => {
    await api.nextBatch();
    setCompleted(null);
    await refreshActive();
  }, [refreshActive]);

  return (
    <div className="station">
      <TopBar
        context={active?.context ?? null}
        session={session}
        onLogout={() => void onLogout()}
      />

      <main className="view">
        {fatal !== null && (
          <div className="login__error" role="alert">
            {fatal}
          </div>
        )}

        {session === null ? (
          <Login
            scannerAvailable={status?.scanner.link === 'available'}
            manualEntryPermitted={status?.scanner.manualEntryPermitted ?? false}
            onLoggedIn={onLoggedIn}
          />
        ) : completed !== null ? (
          <Completion
            result={completed}
            pendingSync={status?.orgatex.pendingSyncCount ?? null}
            onNextBatch={() => void onNextBatch()}
          />
        ) : active === null || active.context === null ? (
          <BatchQueue onSelected={() => void refreshActive()} />
        ) : (
          <Weigh
            active={active}
            onChanged={() => void refreshActive()}
            onBatchComplete={() => void onBatchComplete()}
          />
        )}
      </main>

      <StatusStrip status={status} />
    </div>
  );
}
