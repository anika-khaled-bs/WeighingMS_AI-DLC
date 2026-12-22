import type { Role, Session } from './identity-service.js';

/**
 * The single authorisation decision function — FR-28, NFR-12.
 *
 * Every privileged action in the product passes through here, by whatever route:
 * button, function key, or a direct API call. Scattered checks cannot be reviewed
 * as a set, and FR-35's function keys are a second input path to the same actions —
 * the likeliest place for an unguarded action to ship.
 *
 * ⚠️  **FAILS CLOSED.** An action with no registered rule is REFUSED, not permitted.
 * Defaulting to permitted is how authorisation gaps ship: someone adds an action,
 * forgets the rule, and it works in testing.
 */

export type Action =
  | 'select-batch'
  | 'start-component'
  | 'tare'
  | 'retare'
  | 'confirm-weighing'
  | 'quit-component'
  | 'override-tolerance'
  | 'complete-batch'
  | 'print-ticket'
  | 'reprint-ticket'
  | 'export-traceability';

export type AuthorisationDecision =
  | { readonly permitted: true }
  | {
      readonly permitted: false;
      readonly reason: 'NOT_AUTHENTICATED' | 'INSUFFICIENT_ROLE' | 'UNREGISTERED_ACTION';
      /** Named so the UI can say what is needed, not merely that it was refused. */
      readonly requiredRole?: Role;
    };

interface Rule {
  readonly minimumRole: Role;
  /**
   * Whether the action needs supervisor credentials **at the moment of use**,
   * rather than merely a supervisor being logged in.
   */
  readonly requiresStepUp: boolean;
}

/**
 * The complete set of privileged actions.
 *
 * Exhaustive by construction: `Record<Action, Rule>` means adding a member to
 * `Action` without a rule is a **compile error**, not a runtime gap. That is
 * stronger than a lookup that returns undefined, because it cannot reach
 * production.
 */
const RULES: Record<Action, Rule> = {
  'select-batch': { minimumRole: 'operator', requiresStepUp: false },
  'start-component': { minimumRole: 'operator', requiresStepUp: false },
  tare: { minimumRole: 'operator', requiresStepUp: false },
  retare: { minimumRole: 'operator', requiresStepUp: false },
  'confirm-weighing': { minimumRole: 'operator', requiresStepUp: false },
  'quit-component': { minimumRole: 'operator', requiresStepUp: false },
  'complete-batch': { minimumRole: 'operator', requiresStepUp: false },
  'print-ticket': { minimumRole: 'operator', requiresStepUp: false },
  'reprint-ticket': { minimumRole: 'operator', requiresStepUp: false },

  // Accepting an out-of-tolerance weighing is a deliberate exception to the
  // product's core safety rule. Supervisor credentials at the moment of use.
  'override-tolerance': { minimumRole: 'supervisor', requiresStepUp: true },

  // An export leaves the station and may be forwarded on. Who took a copy of the
  // batch record is a reasonable question.
  'export-traceability': { minimumRole: 'supervisor', requiresStepUp: false },
};

const ROLE_RANK: Record<Role, number> = { operator: 0, supervisor: 1 };

export function authorise(
  action: Action,
  session: Session | undefined,
): AuthorisationDecision {
  // Checked before the rule lookup: an unauthenticated caller is refused whatever
  // the action, and no domain logic runs.
  if (session === undefined) {
    return { permitted: false, reason: 'NOT_AUTHENTICATED' };
  }

  const rule = RULES[action] as Rule | undefined;
  if (rule === undefined) {
    // Unreachable while `Action` and `RULES` stay in step, which the type system
    // enforces. Retained because the type can be subverted by a cast at a call
    // site, and the safe answer to "I don't know" is no.
    return { permitted: false, reason: 'UNREGISTERED_ACTION' };
  }

  if (ROLE_RANK[session.role] < ROLE_RANK[rule.minimumRole]) {
    return {
      permitted: false,
      reason: 'INSUFFICIENT_ROLE',
      requiredRole: rule.minimumRole,
    };
  }

  return { permitted: true };
}

/**
 * Whether an action needs supervisor credentials at the moment of use.
 *
 * Distinct from `authorise`: a supervisor who is logged in is still required to
 * re-enter credentials for an override. Being logged in is not the same as
 * authorising, and the audit needs the approval to be a deliberate act.
 */
export function requiresStepUp(action: Action): boolean {
  return RULES[action].requiresStepUp;
}

/** Every action, for the matrix test. */
export const ALL_ACTIONS = Object.keys(RULES) as readonly Action[];
