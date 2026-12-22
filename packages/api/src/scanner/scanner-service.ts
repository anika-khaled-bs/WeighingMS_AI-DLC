import type { AuditLog } from '../audit/audit-log.js';
import type { ScannerPort } from '../adapters/scanner/port.js';
import type { Classifier, ScanKind, Classification } from './classify.js';

/**
 * Scanner availability and the degradation policy — FR-33, FR-34, D-12.
 *
 * **The decision this unit was blocked on, now settled.**
 *
 * System Context §7 graded scanner failure as *soft* — fall back to touch. But
 * D-05 makes login badge-scan plus PIN, so a dead scanner would have locked out
 * every operator: soft in one place, total in another.
 *
 * D-12 resolves it with a manual credential-entry fallback. See **ADR-8** for the
 * security cost, which is real.
 */

export type ScannerLink = 'available' | 'unavailable' | 'unknown';

export interface ScannerHealth {
  readonly link: ScannerLink;
  readonly lastSuccessAt: string | undefined;
  readonly lastFailureAt: string | undefined;
  /** True when the degraded login path is permitted right now. */
  readonly manualEntryPermitted: boolean;
}

/**
 * What the operator may do instead when the scanner is dead.
 *
 * Each fallback is a different grade of concession, which is why they are
 * separate values rather than a single "degraded" flag.
 */
export type Fallback =
  | 'touch-selection'
  | 'manual-credential-entry'
  | 'manual-verification';

export interface ScannerService {
  health(): ScannerHealth;
  /** Probe the device and update health. */
  refresh(): Promise<ScannerHealth>;
  scanExpecting(payload: string, kind: ScanKind): Classification;
  /** Whether a given fallback is permitted given current device state. */
  fallbackPermitted(fallback: Fallback): boolean;
  /**
   * Record that a precondition was satisfied by hand rather than by scan.
   *
   * Audited, always. Bypassing a verification step is exactly what an auditor
   * asks about later, and a fallback that leaves no trace is worse than no
   * fallback.
   */
  recordManualFallback(
    fallback: Fallback,
    operatorId: string,
    context: { batchId?: string; componentId?: string; subject?: string },
  ): void;
}

export function createScannerService(
  port: ScannerPort,
  classifier: Classifier,
  audit: AuditLog,
): ScannerService {
  let link: ScannerLink = 'unknown';
  let lastSuccessAt: string | undefined;
  let lastFailureAt: string | undefined;

  function snapshot(): ScannerHealth {
    return {
      link,
      lastSuccessAt,
      lastFailureAt,
      // Gated on the scanner ACTUALLY being unavailable. Otherwise the manual
      // path becomes the convenient default, badges become decorative, and the
      // second factor is lost permanently rather than during an outage.
      manualEntryPermitted: link === 'unavailable',
    };
  }

  function markFailure(): void {
    const was = link;
    link = 'unavailable';
    lastFailureAt = new Date().toISOString();
    if (was !== 'unavailable') {
      audit.append({
        eventType: 'DEVICE_UNAVAILABLE',
        subject: 'scanner',
        detail: { device: 'scanner', manualEntryEnabled: true },
      });
    }
  }

  function markSuccess(): void {
    const was = link;
    link = 'available';
    lastSuccessAt = new Date().toISOString();
    if (was === 'unavailable') {
      audit.append({
        eventType: 'DEVICE_RECOVERED',
        subject: 'scanner',
        detail: { device: 'scanner', manualEntryEnabled: false },
      });
    }
  }

  return {
    health: snapshot,

    async refresh(): Promise<ScannerHealth> {
      const result = await port.status();
      if (result.ok && result.value.connected) {
        markSuccess();
      } else {
        markFailure();
      }
      return snapshot();
    },

    scanExpecting(payload: string, kind: ScanKind): Classification {
      // A scan arriving at all proves the device is alive, so health is updated
      // from real traffic rather than only from polling.
      markSuccess();
      return classifier.expect(payload, kind);
    },

    fallbackPermitted(fallback: Fallback): boolean {
      switch (fallback) {
        case 'touch-selection':
          // ALWAYS available. FR-03 permits scan *or* touch, so this is not a
          // degradation at all — it is the second supported input method.
          return true;
        case 'manual-credential-entry':
        case 'manual-verification':
          // Only while the device is actually down (D-12).
          return link === 'unavailable';
      }
    },

    recordManualFallback(fallback, operatorId, context): void {
      audit.append({
        eventType:
          fallback === 'manual-verification'
            ? 'IDENTITY_VERIFICATION_FAILED'
            : 'LOT_CAPTURED_MANUALLY',
        actorId: operatorId,
        ...(context.batchId === undefined ? {} : { batchId: context.batchId }),
        ...(context.componentId === undefined ? {} : { componentId: context.componentId }),
        ...(context.subject === undefined ? {} : { subject: context.subject }),
        detail: {
          fallback,
          reason: 'scanner unavailable',
          degraded: true,
        },
      });
    },
  };
}
