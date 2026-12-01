/** Types used only by MoeDropdown. Do not import or modify ../SelectTypes. */
export type MoeDropdownSize = 'sm' | 'md' | 'lg';
export type MoeDropdownValue = string | number;

interface MoeDropdownBaseItem {
  /** Stable and unique within the complete dropdown tree. */
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly hidden?: boolean;
  readonly wrapLabel?: boolean;
}

/** A leaf is always selectable unless disabled. */
export interface MoeDropdownLeaf extends MoeDropdownBaseItem {
  readonly value: MoeDropdownValue;
  readonly children?: never;
}

/** A parent is expandable, not selectable, and must have a child. */
export interface MoeDropdownParent extends MoeDropdownBaseItem {
  readonly value?: never;
  readonly children: readonly [MoeDropdownItem, ...MoeDropdownItem[]];
}

export type MoeDropdownItem = MoeDropdownLeaf | MoeDropdownParent;

export interface MoeDropdownGroup {
  readonly label: string;
  readonly items: readonly MoeDropdownItem[];
  readonly disabled?: boolean;
}

export interface MoeDropdownSelectionChange {
  readonly value: MoeDropdownValue;
  readonly item: MoeDropdownLeaf;
}
