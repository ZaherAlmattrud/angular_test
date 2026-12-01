import {
  type MoeDropdownGroup,
  type MoeDropdownItem,
  type MoeDropdownLeaf,
  type MoeDropdownParent,
  type MoeDropdownValue
} from './dropdown.types';

/** The tree is view data only: never mutate the objects supplied by consumers. */
export interface MoeDropdownRow {
  readonly item: MoeDropdownItem;
  readonly parentId: string | null;
  readonly depth: number;
  readonly disabled: boolean;
  readonly expanded: boolean;
  readonly children: readonly MoeDropdownRow[];
}

export interface MoeDropdownVisibleGroup {
  /** Stable for a given groups array; used only for rendering. */
  readonly index: number;
  readonly label: string;
  readonly disabled: boolean;
  readonly rows: readonly MoeDropdownRow[];
}

export interface MoeDropdownNavigationEntry {
  readonly key: string;
  readonly parentKey: string | null;
  readonly row: MoeDropdownRow;
}

export function isDropdownParent(
  item: MoeDropdownItem,
): item is MoeDropdownParent {
  // Runtime check matters because a server can send malformed JSON.
  return Array.isArray(item.children) && item.children.length > 0;
}

export function isDropdownLeaf(item: MoeDropdownItem): item is MoeDropdownLeaf {
  return (
    !isDropdownParent(item) &&
    (typeof item.value === 'string' || typeof item.value === 'number')
  );
}

export function hasDropdownTree(
  items: readonly MoeDropdownItem[],
  groups: readonly MoeDropdownGroup[],
): boolean {
  // Static group labels still use the tree rendering for their child rows.
  if (groups.length > 0) return true;
  return items.some((item) => isDropdownParent(item));
}

export function findDropdownLeaf(
  items: readonly MoeDropdownItem[],
  groups: readonly MoeDropdownGroup[],
  value: MoeDropdownValue | null,
): MoeDropdownLeaf | null {
  if (value === null) return null;
  for (const roots of [items, ...groups.map((group) => group.items)]) {
    const path = findDropdownPath(roots, value);
    if (path?.length) {
      const leaf = path[path.length - 1];
      if (isDropdownLeaf(leaf)) return leaf;
    }
  }
  return null;
}

/** Includes the matching leaf at the end of the path. */
export function findDropdownPath(
  items: readonly MoeDropdownItem[],
  value: MoeDropdownValue,
): readonly MoeDropdownItem[] | null {
  for (const item of items) {
    if (isDropdownLeaf(item) && Object.is(item.value, value)) return [item];
    if (isDropdownParent(item)) {
      const path = findDropdownPath(item.children, value);
      if (path) return [item, ...path];
    }
  }
  return null;
}

/**
 * Search keeps matching ancestor paths. A parent or section label match reveals
 * its descendants; ancestor expansion during search is only temporary.
 */
export function visibleDropdownRows(
  items: readonly MoeDropdownItem[],
  expandedIds: ReadonlySet<string>,
  matches: (label: string) => boolean,
  searching: boolean,
  depth = 1,
  parentId: string | null = null,
  inheritedDisabled = false,
  showAll = false,
): readonly MoeDropdownRow[] {
  const result: MoeDropdownRow[] = [];
  for (const item of items) {
    if (item.hidden) continue;
    const matched = showAll || matches(item.label);
    const isParent = isDropdownParent(item);
    const childMatches = isParent
      ? visibleDropdownRows(
          item.children,
          expandedIds,
          matches,
          searching,
          depth + 1,
          item.id,
          inheritedDisabled || !!item.disabled,
          matched,
        )
      : [];
    if (searching && !matched && childMatches.length === 0) continue;
    const expanded = isParent && (searching || expandedIds.has(item.id));
    result.push({
      item,
      parentId,
      depth,
      disabled: inheritedDisabled || !!item.disabled,
      expanded,
      children: expanded ? childMatches : [],
    });
  }
  return result;
}

export function visibleDropdownGroups(
  groups: readonly MoeDropdownGroup[],
  expandedIds: ReadonlySet<string>,
  matches: (label: string) => boolean,
  searching: boolean,
): readonly MoeDropdownVisibleGroup[] {
  const result: MoeDropdownVisibleGroup[] = [];
  groups.forEach((group, index) => {
    const groupMatches = matches(group.label);
    const rows = visibleDropdownRows(
      group.items,
      expandedIds,
      matches,
      searching,
      1,
      null,
      !!group.disabled,
      groupMatches,
    );
    // Empty/fully hidden sections are not useful to display.
    if (rows.length === 0) return;
    result.push({
      index,
      label: group.label,
      disabled: !!group.disabled,
      rows,
    });
  });
  return result;
}

/** The visual order is the keyboard order. Only enabled rows are navigable. */
export function dropdownNavigation(
  groups: readonly MoeDropdownVisibleGroup[],
  roots: readonly MoeDropdownRow[],
): readonly MoeDropdownNavigationEntry[] {
  const result: MoeDropdownNavigationEntry[] = [];
  const visit = (rows: readonly MoeDropdownRow[], parentKey: string | null) => {
    for (const row of rows) {
      const key = `item:${row.item.id}`;
      if (!row.disabled) result.push({ key, parentKey, row });
      visit(row.children, key);
    }
  };
  for (const group of groups) {
    visit(group.rows, null);
  }
  visit(roots, null);
  return result;
}
