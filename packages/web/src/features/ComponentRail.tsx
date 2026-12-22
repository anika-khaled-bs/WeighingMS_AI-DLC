import { memo } from 'react';
import type { ActiveView, ComponentSummary, WeighingRecord } from '../api.js';

/**
 * The component rail — bolt 042, FR-06, FR-24.
 *
 * The operator's sense of progress through the batch, and the backbone of the
 * Step 23 continuous recording.
 *
 * Swatch colours come from MASTER DATA, not CSS constants. Hard-coding them would
 * be a Rule 5 violation disguised as styling.
 */
export const ComponentRail = memo(function ComponentRail({
  components,
  progress,
  records,
}: {
  components: readonly ComponentSummary[];
  progress: ActiveView['progress'];
  records: readonly WeighingRecord[];
}): React.JSX.Element {
  const stateOf = new Map(progress.map((p) => [p.componentId, p.state]));
  const actualOf = new Map(records.map((r) => [r.componentId, r]));

  return (
    <nav aria-label="Components" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {components.map((component) => {
        const state = stateOf.get(component.componentId) ?? 'pending';
        const record = actualOf.get(component.componentId);
        return (
          <div
            key={component.componentId}
            aria-current={state === 'active' ? 'step' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minHeight: 'var(--touch-min)',
              padding: '10px 14px',
              background: state === 'active' ? 'var(--hmi-panel-2)' : 'var(--hmi-panel)',
              border: `1px solid ${state === 'active' ? 'var(--steel)' : 'var(--hmi-line)'}`,
              borderRadius: 6,
              // A done component is inert — reopening it would contradict DR-02.
              opacity: state === 'done' ? 0.65 : 1,
            }}
          >
            <span
              aria-hidden
              style={{
                width: 14,
                height: 14,
                borderRadius: 3,
                background: component.colour,
                flexShrink: 0,
              }}
            />
            <span style={{ flex: 1, fontSize: 14 }}>{component.name}</span>
            <span className="topbar__label">
              {record !== undefined
                ? // An overridden component is shown as overridden, never as done.
                  record.overridden
                  ? 'OVR'
                  : `${record.actualQty} ${record.unit}`
                : state === 'active'
                  ? '●'
                  : ''}
            </span>
          </div>
        );
      })}
    </nav>
  );
});
