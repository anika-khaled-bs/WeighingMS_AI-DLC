import { useState } from 'react';
import { api, ApiError, type Session } from '../api.js';

/**
 * The login screen — bolt 040, FR-28, NFR-07, NFR-12, D-05, D-12.
 *
 * **No login exists in the prototype.** This screen is designed entirely from
 * requirements, in the prototype's visual language.
 *
 * ⚠️  **SECURITY**
 *
 * - The PIN is `type="password"` and `autoComplete="off"`. Autofill on a shared
 *   terminal is a credential leak, not a convenience.
 * - The PIN is held in component state only for the duration of entry and is
 *   cleared on every outcome, success or failure.
 * - The refusal message is **generic** and identical for an unknown badge and a
 *   wrong PIN. Distinguishing them hands an attacker an enumeration oracle, and
 *   the server already returns one failure value for the same reason.
 * - Nothing here is logged.
 */
export function Login({
  scannerAvailable,
  manualEntryPermitted,
  onLoggedIn,
}: {
  scannerAvailable: boolean;
  manualEntryPermitted: boolean;
  onLoggedIn: (session: Session) => void;
}): React.JSX.Element {
  const [badgeId, setBadgeId] = useState('');
  const [operatorId, setOperatorId] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The manual path appears ONLY when the server says the scanner is down
  // (D-12, ADR-8). It is a degradation, not an alternative — if it were always
  // offered it would become the default and the second factor would be lost.
  const [useManual, setUseManual] = useState(false);
  const manualActive = useManual && manualEntryPermitted;

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = manualActive
        ? await api.loginManual(operatorId.trim(), pin)
        : await api.login(badgeId.trim(), pin);
      onLoggedIn(result.session);
    } catch (caught) {
      // ONE message for every refusal cause. The server distinguishes rate
      // limiting because the operator needs to know to wait, but never which
      // factor failed.
      setError(
        caught instanceof ApiError && caught.code === 'RATE_LIMITED'
          ? 'Too many attempts. Wait a few minutes and try again.'
          : caught instanceof ApiError && caught.code === 'FALLBACK_NOT_AVAILABLE'
            ? 'Manual entry is only available while the scanner is unavailable.'
            : 'Not recognised. Check your credentials and try again.',
      );
    } finally {
      // Cleared on EVERY outcome. A PIN left in component state survives in
      // memory and in React dev-tools.
      setPin('');
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={(e) => void submit(e)}>
      <h1 className="view__title" data-testid="view-login">Sign in</h1>

      <p className="login__prompt">
        {manualActive
          ? 'Enter your operator ID and PIN.'
          : scannerAvailable
            ? 'Scan your badge, then enter your PIN.'
            : 'Scanner unavailable — see below.'}
      </p>

      {manualActive ? (
        <label className="login__field">
          <span className="topbar__label">Operator ID</span>
          <input
            className="login__input"
            value={operatorId}
            onChange={(e) => setOperatorId(e.target.value)}
            autoComplete="off"
            autoFocus
            required
          />
        </label>
      ) : (
        <label className="login__field">
          <span className="topbar__label">Badge</span>
          <input
            className="login__input"
            value={badgeId}
            data-testid="badge"
            onChange={(e) => setBadgeId(e.target.value)}
            // A badge id is an authentication factor. No autofill, no history.
            autoComplete="off"
            autoFocus
            required
          />
        </label>
      )}

      <label className="login__field">
        <span className="topbar__label">PIN</span>
        <input
          className="login__input"
          type="password"
          inputMode="numeric"
          value={pin}
          data-testid="pin"
          onChange={(e) => setPin(e.target.value)}
          autoComplete="off"
          required
        />
      </label>

      <button type="submit" className="btn btn--primary" disabled={busy}>
        {busy ? 'Checking…' : 'Sign in'}
      </button>

      {error !== null && (
        <div className="login__error" role="alert">
          {error}
        </div>
      )}

      {manualEntryPermitted && (
        <div className="login__degraded">
          <strong>Scanner unavailable.</strong>{' '}
          {manualActive ? (
            <>
              You are signing in with your operator ID instead of a badge. This is a{' '}
              <strong>weaker</strong> check — an operator ID is not a secret — so it is
              recorded against every weighing you make.{' '}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setUseManual(false);
                  setPin('');
                }}
              >
                Use badge instead
              </button>
            </>
          ) : (
            <>
              You can sign in with your operator ID instead.{' '}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setUseManual(true);
                  setPin('');
                }}
              >
                Use operator ID
              </button>
            </>
          )}
        </div>
      )}
    </form>
  );
}
