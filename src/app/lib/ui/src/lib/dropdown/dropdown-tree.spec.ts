import { describe, expect, it } from 'vitest';
import {
  dropdownNavigation,
  findDropdownLeaf,
  findDropdownPath,
  hasDropdownTree,
  isDropdownLeaf,
  isDropdownParent,
  visibleDropdownGroups,
  visibleDropdownRows,
} from './dropdown-tree';
import type { MoeDropdownGroup, MoeDropdownItem } from './dropdown.types';

const ITEMS = [
  { id: 'independent', label: 'Alpha', value: 'alpha' },
  {
    id: 'parent',
    label: 'Exploration',
    children: [
      { id: 'child', label: 'Geology', value: 'geo' },
      {
        id: 'nested',
        label: 'Seismic studies',
        children: [
          { id: 'grandchild', label: 'Café seismic', value: 'seismic' },
        ],
      },
    ],
  },
] as const satisfies readonly MoeDropdownItem[];

const GROUPS: readonly MoeDropdownGroup[] = [
  { label: 'Activities', items: ITEMS },
  {
    label: 'Disabled group',
    disabled: true,
    items: [{ id: 'locked', label: 'Locked', value: 'locked' }],
  },
];

const all = () => true;
const match = (query: string) => (label: string) =>
  label.toLowerCase().includes(query.toLowerCase());

describe('dropdown-tree helpers', () => {
  it('distinguishes branch and leaf, with any depth', () => {
    expect(isDropdownParent(ITEMS[1])).toBe(true);
    expect(isDropdownLeaf(ITEMS[0])).toBe(true);
    expect(hasDropdownTree(ITEMS, [])).toBe(true);
    expect(hasDropdownTree([ITEMS[0]], [])).toBe(false);
    expect(hasDropdownTree([], GROUPS)).toBe(true);
  });

  it('finds selected leaves and their full ancestors recursively', () => {
    expect(findDropdownLeaf([], GROUPS, 'seismic')?.label).toBe('Café seismic');
    expect(findDropdownLeaf([], GROUPS, null)).toBeNull();
    expect(findDropdownLeaf([], GROUPS, 'unknown')).toBeNull();
    expect(findDropdownPath(ITEMS, 'seismic')?.map((item) => item.id)).toEqual([
      'parent',
      'nested',
      'grandchild',
    ]);
  });

  it('shows only expanded descendants before search', () => {
    const collapsed = visibleDropdownRows(ITEMS, new Set<string>(), all, false);
    expect(collapsed).toHaveLength(2);
    expect(collapsed[1].children).toHaveLength(0);

    const expanded = visibleDropdownRows(
      ITEMS,
      new Set(['parent', 'nested']),
      all,
      false,
    );
    expect(expanded[1].children[1].children[0].item.id).toBe('grandchild');
  });

  it('searches through grandchildren while preserving the ancestor path', () => {
    const rows = visibleDropdownRows(ITEMS, new Set(), match('café'), true);
    expect(rows).toHaveLength(1);
    expect(rows[0].item.id).toBe('parent');
    expect(rows[0].expanded).toBe(true);
    expect(rows[0].children[0].item.id).toBe('nested');
    expect(rows[0].children[0].children[0].item.id).toBe('grandchild');
  });

  it('a matching parent label reveals all its descendants', () => {
    const rows = visibleDropdownRows(
      ITEMS,
      new Set(),
      match('exploration'),
      true,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].children.map((row) => row.item.id)).toEqual([
      'child',
      'nested',
    ]);
  });

  it('group filtering preserves group names and their matches', () => {
    const groups = visibleDropdownGroups(
      GROUPS,
      new Set(),
      match('geology'),
      true,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe('Activities');
    expect(groups[0].rows[0].children[0].item.id).toBe('child');
  });

  it('respects hidden and disabled descendants during navigation', () => {
    const items: readonly MoeDropdownItem[] = [
      { id: 'hidden', label: 'Hidden', value: 'hidden', hidden: true },
      { id: 'disabled', label: 'Disabled', value: 'disabled', disabled: true },
      { id: 'normal', label: 'Normal', value: 'normal' },
    ];
    const rows = visibleDropdownRows(items, new Set(), all, false);
    expect(rows.map((row) => row.item.id)).toEqual(['disabled', 'normal']);
    const nav = dropdownNavigation([], rows);
    expect(nav.map((entry) => entry.key)).toEqual(['item:normal']);
  });

  it('gives nested rows logical parent keys for Left/Right traversal', () => {
    const rows = visibleDropdownRows(
      ITEMS,
      new Set(['parent', 'nested']),
      all,
      false,
    );
    const nav = dropdownNavigation([], rows);
    expect(
      nav.find((entry) => entry.key === 'item:grandchild')?.parentKey,
    ).toBe('item:nested');
    expect(
      nav.find((entry) => entry.key === 'item:parent')?.parentKey,
    ).toBeNull();
  });

  it('propagates a disabled group to every nested child', () => {
    const groups = visibleDropdownGroups(GROUPS, new Set(), all, false);
    const nav = dropdownNavigation(groups, []);
    expect(nav[0].key).toBe('item:independent');
    expect(nav.some((entry) => entry.key.startsWith('group:'))).toBe(false);
    expect(nav.some((entry) => entry.key === 'item:locked')).toBe(false);
  });
});
