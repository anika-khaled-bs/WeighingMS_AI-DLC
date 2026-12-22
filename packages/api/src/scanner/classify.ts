/**
 * Scan classification — FR-03, FR-07, FR-09, FR-28.
 *
 * A scanner returns only a string. This is where it acquires meaning.
 *
 * Classification is **configuration-driven** because FCI's label formats are
 * unknown (brief pin Q18 family). A format change at the customer site must be a
 * settings change, not a release.
 */

export type ScanKind = 'badge' | 'batch' | 'dyestuff' | 'container';

/**
 * A classified identifier.
 *
 * TYPED, not a bare string: the compiler then prevents a scanned container id
 * satisfying a parameter that expects a batch id. That removes a whole class of
 * confusion bug rather than catching it at runtime.
 */
export type ScannedId =
  | { readonly kind: 'badge'; readonly value: string }
  | { readonly kind: 'batch'; readonly value: string }
  | { readonly kind: 'dyestuff'; readonly value: string }
  | { readonly kind: 'container'; readonly value: string };

export type Classification =
  | { readonly ok: true; readonly id: ScannedId }
  | {
      readonly ok: false;
      readonly reason: 'UNRECOGNISED' | 'WRONG_KIND';
      /** What the caller asked for, when it asked for something specific. */
      readonly expected?: ScanKind;
      /** What it actually was, when that is known. Useless messages help nobody. */
      readonly actual?: ScanKind;
      readonly payload: string;
    };

export interface ScanFormat {
  readonly kind: ScanKind;
  /** Source form, so the rule set is data rather than compiled regexes. */
  readonly pattern: string;
}

/**
 * Default formats, matching the training scenario.
 *
 * Precedence is the ARRAY ORDER, so a payload matching two patterns resolves
 * deterministically rather than depending on object iteration.
 */
export const DEFAULT_FORMATS: readonly ScanFormat[] = [
  { kind: 'badge', pattern: '^BADGE-[A-Z0-9-]+$' },
  { kind: 'batch', pattern: '^B-\\d{5}$' },
  { kind: 'container', pattern: '^[CD]-\\d{2}$' },
  { kind: 'dyestuff', pattern: '^(DYE|AUX)-\\d{4}$' },
];

const MAX_PAYLOAD_LENGTH = 256;

export interface Classifier {
  classify(payload: string): Classification;
  /** Classify, requiring a specific kind. Reports what it actually was. */
  expect(payload: string, kind: ScanKind): Classification;
}

export function createClassifier(
  formats: readonly ScanFormat[] = DEFAULT_FORMATS,
): Classifier {
  const compiled = formats.map((f) => ({ kind: f.kind, regex: new RegExp(f.pattern) }));

  function normalise(payload: string): string {
    // Trim and upper-case before matching: a scanner's prefix/suffix framing and a
    // label printed in lower case are both real, and neither should be a rejection.
    return payload.trim().toUpperCase();
  }

  function classify(payload: string): Classification {
    const value = normalise(payload);
    if (value.length === 0 || value.length > MAX_PAYLOAD_LENGTH) {
      return { ok: false, reason: 'UNRECOGNISED', payload };
    }
    const hit = compiled.find((c) => c.regex.test(value));
    if (hit === undefined) {
      return { ok: false, reason: 'UNRECOGNISED', payload };
    }
    return { ok: true, id: { kind: hit.kind, value } as ScannedId };
  }

  return {
    classify,

    expect(payload: string, kind: ScanKind): Classification {
      const result = classify(payload);
      if (!result.ok) {
        return { ...result, expected: kind };
      }
      if (result.id.kind !== kind) {
        // Naming the actual kind is the difference between "not recognised" and
        // "that is a container label, scan the dyestuff" — the second tells the
        // operator what to do next.
        return {
          ok: false,
          reason: 'WRONG_KIND',
          expected: kind,
          actual: result.id.kind,
          payload,
        };
      }
      return result;
    },
  };
}

/**
 * Whether a scanned dyestuff matches a recipe component.
 *
 * ⚠️  **MATCHES ON `code`, NEVER THE COMPONENT ID PREFIX.**
 *
 * In the seed data `DYE-4471-B` carries code `DYE-1180` while `DYE-4471-Y` carries
 * code `DYE-4471`. Matching on the id prefix `DYE-4471` would accept the Blue when
 * the Yellow was called for — a wrong-dye error that FR-07 exists to prevent, and
 * one the operator could not see.
 */
export function matchesComponent(
  scanned: ScannedId,
  component: { readonly code: string },
): boolean {
  return scanned.kind === 'dyestuff' && scanned.value === component.code.toUpperCase();
}
