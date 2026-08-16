export interface Sortable {
  id: string;
  sortOrder: number;
}

const SORT_ORDER_GAP = 1000;

/** sortOrder for a newly-appended item, leaving gaps so single-item reorders stay cheap. */
export function nextSortOrder(items: Sortable[]): number {
  if (items.length === 0) {
    return SORT_ORDER_GAP;
  }
  return Math.max(...items.map((i) => i.sortOrder)) + SORT_ORDER_GAP;
}

export interface SwapResult {
  targetId: string;
  targetNewSortOrder: number;
  neighborId: string;
  neighborNewSortOrder: number;
}

/** null means there's no neighbor in that direction (already first/last) — a no-op, not an error. */
export function computeReorderSwap(
  items: Sortable[],
  targetId: string,
  direction: 'up' | 'down',
): SwapResult | null {
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const targetIndex = sorted.findIndex((i) => i.id === targetId);
  if (targetIndex === -1) {
    return null;
  }
  const neighborIndex = direction === 'up' ? targetIndex - 1 : targetIndex + 1;
  const neighbor = sorted[neighborIndex];
  const target = sorted[targetIndex];
  if (!neighbor || !target) {
    return null;
  }
  return {
    targetId: target.id,
    targetNewSortOrder: neighbor.sortOrder,
    neighborId: neighbor.id,
    neighborNewSortOrder: target.sortOrder,
  };
}
