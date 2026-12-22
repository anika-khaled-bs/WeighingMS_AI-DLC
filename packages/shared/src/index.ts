/**
 * Public surface of @weighingms/shared.
 *
 * `internal/` is deliberately NOT re-exported. The package export map in package.json
 * makes it unresolvable from outside this package, so a raw decimal cannot leak into
 * the product — a leaked decimal is a quantity carrying none of the invariants in
 * ADR-1.
 */
export * from './quantity.js';
export * from './tolerance.js';
export * from './weighing-math.js';
