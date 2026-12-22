import { quantity, type Quantity, type Unit } from '@weighingms/shared';
import type { Db } from '../db/connection.js';
import type { OrgatexPort, RemoteComponent } from '../adapters/orgatex/port.js';

/**
 * Read-through cache of recipes and material masters — FR-05.
 *
 * Cached, therefore never authoritative (DR-03, ADR-3).
 *
 * The decimal story matters more here than anywhere else in the adapter layer: a
 * target is the number the operator weighs against, and it passes
 * MES → JSON string → SQLite TEXT → Quantity without ever becoming a float. Every
 * link in that chain is a place the precision could be lost.
 */

export interface CachedComponent {
  readonly componentId: string;
  /** Material code — the key for identity verification. NOT the id prefix. */
  readonly code: string;
  readonly name: string;
  readonly colour: string;
  readonly sequence: number;
  readonly target: Quantity;
  readonly tolerance: Quantity;
  readonly tare: Quantity;
  readonly unit: Unit;
  readonly scaleId: string;
  /** Progress-bar axis maximum. NOT scale capacity (Finding 10.5). */
  readonly axisMax: string;
  readonly lotId: string;
  readonly containerId: string;
  readonly authoritative: false;
  readonly refreshedAt: string;
}

export interface RecipeSnapshot {
  readonly batchId: string;
  readonly components: readonly CachedComponent[];
  readonly refreshedAt: string | undefined;
  readonly ageMs: number | undefined;
  readonly servedFromCache: boolean;
}

export type RecipeLoadFailure =
  | { readonly kind: 'NOT_CACHED'; readonly message: string }
  | { readonly kind: 'INVALID_RECIPE'; readonly message: string };

export type RecipeResult =
  | { readonly ok: true; readonly recipe: RecipeSnapshot }
  | { readonly ok: false; readonly failure: RecipeLoadFailure };

interface ComponentRow {
  readonly component_id: string;
  readonly code: string;
  readonly name: string;
  readonly colour: string;
  readonly sequence: number;
  readonly target_qty: string;
  readonly tolerance_qty: string;
  readonly unit: string;
  readonly scale_id: string;
  readonly axis_max: string;
  readonly lot_id: string;
  readonly container_id: string;
  readonly tare_qty: string;
  readonly refreshed_at: string;
}

export interface RecipeCache {
  refresh(batchId: string): Promise<RecipeResult>;
  read(batchId: string, now?: number): RecipeResult;
}

/**
 * Reject a recipe the station cannot weigh.
 *
 * Validation happens before anything is cached, so a bad recipe never reaches the
 * operator as a half-rendered rail.
 */
function validate(components: readonly RemoteComponent[]): string | undefined {
  if (components.length === 0) {
    return 'recipe has no components';
  }
  const sequences = new Set<number>();
  for (const c of components) {
    if (sequences.has(c.sequence)) {
      // Progression order would be ambiguous, and FR-24 depends on it.
      return `duplicate sequence ${String(c.sequence)}`;
    }
    sequences.add(c.sequence);

    if (c.toleranceQty.length === 0) {
      return `component ${c.id} has no tolerance`;
    }
    // A target without a tolerance is unweighable; a zero target is a data error.
    if (/^-?0+(\.0+)?$/.test(c.targetQty)) {
      return `component ${c.id} has a zero target`;
    }
  }
  return undefined;
}

export function createRecipeCache(db: Db, port: OrgatexPort): RecipeCache {
  const upsert = db.prepare<
    [
      string, string, string, string, string, number,
      string, string, string, string, string, string, string, string, string,
    ],
    unknown
  >(`
    INSERT INTO cached_component (
      batch_id, component_id, code, name, colour, sequence,
      target_qty, tolerance_qty, unit, scale_id, axis_max,
      lot_id, container_id, tare_qty, refreshed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (batch_id, component_id) DO UPDATE SET
      code = excluded.code, name = excluded.name, colour = excluded.colour,
      sequence = excluded.sequence, target_qty = excluded.target_qty,
      tolerance_qty = excluded.tolerance_qty, unit = excluded.unit,
      scale_id = excluded.scale_id, axis_max = excluded.axis_max,
      lot_id = excluded.lot_id, container_id = excluded.container_id,
      tare_qty = excluded.tare_qty, refreshed_at = excluded.refreshed_at
  `);

  const selectFor = db.prepare<[string], ComponentRow>(
    'SELECT * FROM cached_component WHERE batch_id = ? ORDER BY sequence',
  );
  const deleteFor = db.prepare<[string], unknown>(
    'DELETE FROM cached_component WHERE batch_id = ?',
  );
  const batchExists = db.prepare<[string], { n: number }>(
    'SELECT COUNT(*) AS n FROM cached_batch WHERE batch_id = ?',
  );

  function toComponent(row: ComponentRow): CachedComponent {
    const unit = row.unit as Unit;
    return {
      componentId: row.component_id,
      code: row.code,
      name: row.name,
      colour: row.colour,
      sequence: row.sequence,
      // Parsed straight from the stored decimal string into a Quantity. Never via
      // parseFloat, Number() or a JSON number.
      target: quantity(row.target_qty, unit),
      tolerance: quantity(row.tolerance_qty, unit),
      tare: quantity(row.tare_qty, unit),
      unit,
      scaleId: row.scale_id,
      axisMax: row.axis_max,
      lotId: row.lot_id,
      containerId: row.container_id,
      authoritative: false,
      refreshedAt: row.refreshed_at,
    };
  }

  function snapshot(batchId: string, servedFromCache: boolean, now: number): RecipeResult {
    const rows = selectFor.all(batchId);
    if (rows.length === 0) {
      return {
        ok: false,
        failure: { kind: 'NOT_CACHED', message: `No cached recipe for ${batchId}` },
      };
    }
    const refreshedAt = rows[0]?.refreshed_at;
    return {
      ok: true,
      recipe: {
        batchId,
        components: rows.map(toComponent),
        refreshedAt,
        ageMs: refreshedAt === undefined ? undefined : now - Date.parse(refreshedAt),
        servedFromCache,
      },
    };
  }

  return {
    async refresh(batchId: string): Promise<RecipeResult> {
      const result = await port.fetchRecipe(batchId);
      const now = Date.now();

      if (!result.ok) {
        // Unreachable MES: serve what we have (NFR-03). A rejected or malformed
        // response is the same from here — the cache is all there is.
        return snapshot(batchId, true, now);
      }

      const problem = validate(result.value.components);
      if (problem !== undefined) {
        // Rejected BEFORE caching, so a bad recipe never reaches the operator as a
        // half-rendered component rail.
        return {
          ok: false,
          failure: { kind: 'INVALID_RECIPE', message: problem },
        };
      }

      if ((batchExists.get(batchId)?.n ?? 0) === 0) {
        return {
          ok: false,
          failure: {
            kind: 'INVALID_RECIPE',
            message: `batch ${batchId} is not in the cached queue`,
          },
        };
      }

      const timestamp = new Date(now).toISOString();
      db.transaction(() => {
        // Replace wholesale (ADR-3): a component dropped upstream must not linger.
        deleteFor.run(batchId);
        for (const c of result.value.components) {
          upsert.run(
            batchId, c.id, c.code, c.name, c.colour, c.sequence,
            c.targetQty, c.toleranceQty, c.unit, c.scaleId, c.axisMax,
            c.lotId, c.containerId, c.tareQty, timestamp,
          );
        }
      })();

      return snapshot(batchId, false, now);
    },

    read(batchId: string, now: number = Date.now()): RecipeResult {
      return snapshot(batchId, true, now);
    },
  };
}
