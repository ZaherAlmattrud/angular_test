import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostListener,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import {
  CdkConnectedOverlay,
  type ConnectedPosition,
  Overlay,
  OverlayModule,
  type ScrollStrategy,
} from '@angular/cdk/overlay';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  tablerCheck,
  tablerChevronDown,
  tablerChevronRight,
  tablerLoader2,
  tablerSearch,
} from '@ng-icons/tabler-icons';
import { MoeTooltip } from '../tooltip/tooltip';
import {
  type MoeDropdownGroup,
  type MoeDropdownItem,
  type MoeDropdownLeaf,
  type MoeDropdownSelectionChange,
  type MoeDropdownSize,
  type MoeDropdownValue,
} from './dropdown.types';
import {
  dropdownNavigation,
  findDropdownLeaf,
  findDropdownPath,
  hasDropdownTree,
  isDropdownLeaf,
  isDropdownParent,
  type MoeDropdownNavigationEntry,
  type MoeDropdownRow,
  type MoeDropdownVisibleGroup,
  visibleDropdownGroups,
  visibleDropdownRows,
} from './dropdown-tree';

export type {
  MoeDropdownGroup,
  MoeDropdownItem,
  MoeDropdownLeaf,
  MoeDropdownParent,
  MoeDropdownSelectionChange,
  MoeDropdownSize,
  MoeDropdownValue,
} from './dropdown.types';

interface LabelPart {
  readonly text: string;
  readonly highlighted: boolean;
}

let nextDropdownId = 0;

@Component({
  selector: 'moe-dropdown',
  standalone: true,
  imports: [NgIcon, OverlayModule, NgTemplateOutlet, MoeTooltip],
  providers: [
    provideIcons({
      tablerCheck,
      tablerChevronDown,
      tablerChevronRight,
      tablerLoader2,
      tablerSearch,
    }),
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => MoeDropdown),
      multi: true,
    },
  ],
  host: {
    'data-moe-component': 'dropdown',
    '[class.moe-dropdown-host--full]': 'fullWidth',
    '[class.moe-dropdown-host--disabled]': 'isDisabled',
  },
  templateUrl: './dropdown.html',
  styleUrl: './dropdown.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoeDropdown implements ControlValueAccessor, OnChanges {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly overlay = inject(Overlay);

  // Only used for overlay repositioning. Scrolls in arbitrary overflow
  // Public API: the dropdown is single-select; multiselect has its own types.
  @Input() id: string | null = null;

  @ViewChild(CdkConnectedOverlay)
  private connectedOverlay?: CdkConnectedOverlay;
  private overlayTracking = false;
  private overlayFrame: number | null = null;
  private overlayWidthSyncPending = false;
  private triggerResizeObserver: ResizeObserver | null = null;
  @Input() size: MoeDropdownSize = 'sm';

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.scheduleOverlayUpdate(true);
  }
  @Input() items: readonly MoeDropdownItem[] = [];
  @Input() label: string | null = null;
  @Input() hint: string | null = null;
  @Input() errorMessage: string | null = null;
  @Input() name: string | null = null;
  @Input() placeholder: string | null = null;
  @Input() ariaLabel: string | null = null;
  @Input() describedBy: string | null = null;
  @Input() groups: readonly MoeDropdownGroup[] = [];
  @Input({ transform: booleanAttribute }) invalid = false;
  @Input({ transform: booleanAttribute }) disabled = false;
  @Input({ transform: booleanAttribute }) loading = false;
  @Input({ transform: booleanAttribute }) required = false;
  @Input({ transform: booleanAttribute }) fullWidth = true;
  @Input({ transform: booleanAttribute }) searchable = false;
  @Output() readonly valueChange = new EventEmitter<MoeDropdownValue>();
  @Output() readonly selectionChange =
    new EventEmitter<MoeDropdownSelectionChange>();

  @Input() emptyLabel = 'No options';
  @Input() searchPlaceholder = 'Search options...';
  @Input() searchAriaLabel = 'Search options';
  @Input() noResultsLabel = 'No matching results';
  // ancestors are captured here without requiring cdkScrollable at call sites.
  protected readonly overlayScrollStrategy: ScrollStrategy =
    this.overlay.scrollStrategies.noop();
  protected isTree = false;

  protected readonly generatedId = `moe-dropdown-${++nextDropdownId}`;
  protected currentValue: MoeDropdownValue | null = null;
  protected isOpen = false;
  protected searchQuery = '';
  protected overlayDirection: 'ltr' | 'rtl' = 'ltr';
  protected visibleItems: readonly MoeDropdownRow[] = [];
  protected visibleGroups: readonly MoeDropdownVisibleGroup[] = [];
  protected navigation: readonly MoeDropdownNavigationEntry[] = [];
  protected activeKey: string | null = null;
  protected readonly overlayPositions: ConnectedPosition[] = [
    {
      originX: 'start',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'top',
      offsetY: 4,
    },
    {
      originX: 'start',
      originY: 'top',
      overlayX: 'start',
      overlayY: 'bottom',
      offsetY: -4,
    },
    {
      originX: 'end',
      originY: 'bottom',
      overlayX: 'end',
      overlayY: 'top',
      offsetY: 4,
    },
    {
      originX: 'end',
      originY: 'top',
      overlayX: 'end',
      overlayY: 'bottom',
      offsetY: -4,
    },
  ];
  private readonly expandedIds = new Set<string>();
  private controlDisabled = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopOverlayTracking());
  }

  /** Optional non-forms value API. Don't combine [value] with formControl. */
  @Input()
  set value(value: MoeDropdownValue | null) {
    this.currentValue = value;
    this.restoreSelectedPath();
    this.rebuildView();
    this.cdr.markForCheck();
  }

  protected get displayLabel(): string {
    return (
      findDropdownLeaf(this.items, this.groups, this.currentValue)?.label ??
      this.placeholder ??
      ''
    );
  }

  protected get isPlaceholderVisible(): boolean {
    return (
      findDropdownLeaf(this.items, this.groups, this.currentValue) === null
    );
  }

  protected get hasOptions(): boolean {
    return this.visibleItems.length > 0 || this.visibleGroups.length > 0;
  }

  protected get activeOptionId(): string | null {
    if (
      !this.isOpen ||
      !this.activeKey ||
      !this.navigation.some((entry) => entry.key === this.activeKey)
    ) {
      return null;
    }
    return this.itemId(this.activeKey.slice(5));
  }
  get value(): MoeDropdownValue | null {
    return this.currentValue;
  }

  protected get triggerId(): string {
    return this.id ?? this.generatedId;
  }
  protected get labelId(): string {
    return `${this.triggerId}-label`;
  }
  protected get listboxId(): string {
    return `${this.triggerId}-listbox`;
  }
  protected get hintId(): string {
    return `${this.triggerId}-hint`;
  }
  protected get errorId(): string {
    return `${this.triggerId}-error`;
  }
  protected get isDisabled(): boolean {
    return this.disabled || this.controlDisabled || this.loading;
  }

  protected get ariaDescribedBy(): string | null {
    const internalId =
      this.invalid && this.errorMessage
        ? this.errorId
        : this.hint
          ? this.hintId
          : null;
    const ids = [this.describedBy, internalId].filter(
      (id): id is string => !!id,
    );
    return ids.length ? ids.join(' ') : null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['disabled'] || changes['loading']) && this.isDisabled) {
      this.close();
    }
    if (changes['searchable'] && !this.searchable) this.searchQuery = '';
    if (changes['items'] || changes['groups'] || changes['searchable']) {
      if (changes['items'] || changes['groups']) this.restoreSelectedPath();
      // Do not close when API data changes. Reconcile active focus instead.
      this.rebuildView();
      this.scheduleOverlayUpdate(true);
    }
  }

  writeValue(value: MoeDropdownValue | null): void {
    this.currentValue = value;
    this.restoreSelectedPath();
    this.rebuildView();
    this.cdr.markForCheck();
  }

  setDisabledState(disabled: boolean): void {
    this.controlDisabled = disabled;
    if (disabled) this.close();
    this.cdr.markForCheck();
  }

  protected toggleOpen(): void {
    if (this.isDisabled) return;
    if (this.isOpen) this.close();
    else this.open();
  }

  protected handleOverlayKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    this.closeAndFocusTrigger();
  }
  registerOnChange(fn: (value: MoeDropdownValue | null) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  protected handleOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    const trigger = this.elementRef.nativeElement.querySelector(
      '.moe-dropdown__trigger',
    );
    if (!target || trigger?.contains(target)) return;
    // Do not steal focus from the control the user clicked.
    this.close();
  }

  protected isParent(item: MoeDropdownItem): boolean {
    return isDropdownParent(item);
  }

  protected isSelected(item: MoeDropdownItem): boolean {
    return isDropdownLeaf(item) && Object.is(item.value, this.currentValue);
  }

  protected isActiveItem(item: MoeDropdownItem): boolean {
    return this.activeKey === `item:${item.id}`;
  }

  protected itemId(id: string): string {
    return `${this.triggerId}-item-${encodeURIComponent(id).replace(/%/g, '_')}`;
  }

  protected onItemClick(row: MoeDropdownRow): void {
    if (row.disabled || this.isDisabled) return;
    this.activeKey = `item:${row.item.id}`;
    if (isDropdownParent(row.item)) this.toggleItem(row.item.id);
    else if (isDropdownLeaf(row.item)) this.selectItem(row.item);
  }

  protected onItemHover(row: MoeDropdownRow): void {
    if (!row.disabled) this.activeKey = `item:${row.item.id}`;
  }

  protected onSearch(event: Event): void {
    this.searchQuery = (event.target as HTMLInputElement).value;
    this.activeKey = null;
    this.rebuildView();
    this.activeKey =
      this.navigation.find((entry) => isDropdownLeaf(entry.row.item))?.key ??
      this.navigation[0]?.key ??
      null;
    this.scheduleOverlayUpdate();
  }

  protected handleSearchKeydown(event: KeyboardEvent): void {
    if (this.handleNavigationKey(event)) {
      event.stopPropagation();
    }
  }

  protected handleKeydown(event: KeyboardEvent): void {
    this.handleNavigationKey(event);
  }

  protected optionLabelParts(label: string): readonly LabelPart[] {
    const query = this.normalizeSearchValue(this.searchQuery);
    if (!query) return [{ text: label, highlighted: false }];
    const chars = Array.from(label);
    const sourceIndexes: number[] = [];
    let normalized = '';
    chars.forEach((char, index) => {
      for (const letter of this.normalizeCharacter(char)) {
        normalized += letter;
        sourceIndexes.push(index);
      }
    });
    const start = normalized.indexOf(query);
    if (start < 0) return [{ text: label, highlighted: false }];
    const first = sourceIndexes[start];
    const last = sourceIndexes[start + query.length - 1];
    if (first === undefined || last === undefined)
      return [{ text: label, highlighted: false }];
    const parts: LabelPart[] = [];
    if (first > 0)
      parts.push({ text: chars.slice(0, first).join(''), highlighted: false });
    parts.push({
      text: chars.slice(first, last + 1).join(''),
      highlighted: true,
    });
    if (last + 1 < chars.length) {
      parts.push({ text: chars.slice(last + 1).join(''), highlighted: false });
    }
    return parts;
  }

  protected onOverlayAttach(): void {
    this.startOverlayTracking();
    this.startTriggerResizeTracking();
    this.connectedOverlay?.overlayRef.setDirection(this.overlayDirection);
    queueMicrotask(() => {
      if (!this.isOpen) return;
      this.syncOverlayWidth();
      this.updateOverlayPosition();
      // Opening with a selected item already sets activeKey. Reveal that item
      // at the top of the visible list, including inside nested branches.
      this.scrollActiveIntoView('start');
    });
  }

  protected onOverlayDetach(): void {
    this.stopOverlayTracking();
    if (this.isOpen) this.close();
  }

  private readonly documentScrollHandler = (): void =>
    this.scheduleOverlayUpdate();

  private onChange: (value: MoeDropdownValue | null) => void = () => undefined;

  private onTouched: () => void = () => undefined;

  private open(direction: 1 | -1 = 1): void {
    if (this.isDisabled) return;
    this.updateOverlayDirection();
    this.restoreSelectedPath();
    this.isOpen = true;
    this.rebuildView();
    const selected = this.navigation.find(
      (entry) =>
        isDropdownLeaf(entry.row.item) &&
        Object.is(entry.row.item.value, this.currentValue),
    );
    this.activeKey =
      selected?.key ??
      (direction === 1
        ? this.navigation[0]?.key
        : this.navigation[this.navigation.length - 1]?.key) ??
      null;
    this.cdr.markForCheck();
  }

  private close(): void {
    if (!this.isOpen && !this.activeKey && !this.searchQuery) return;
    this.stopOverlayTracking();
    this.isOpen = false;
    this.activeKey = null;
    this.searchQuery = '';
    this.rebuildView();
    this.cdr.markForCheck();
  }

  private closeAndFocusTrigger(): void {
    this.close();
    this.focusTrigger();
  }

  private rebuildView(): void {
    this.isTree = hasDropdownTree(this.items, this.groups);
    const query = this.normalizeSearchValue(this.searchQuery);
    const searching = query.length > 0;
    const matches = (label: string): boolean =>
      !searching || this.normalizeSearchValue(label).includes(query);
    this.visibleGroups = visibleDropdownGroups(
      this.groups,
      this.expandedIds,
      matches,
      searching,
    );
    this.visibleItems = visibleDropdownRows(
      this.items,
      this.expandedIds,
      matches,
      searching,
    );
    this.navigation = dropdownNavigation(this.visibleGroups, this.visibleItems);
    if (
      this.activeKey &&
      !this.navigation.some((entry) => entry.key === this.activeKey)
    ) {
      this.activeKey = this.navigation[0]?.key ?? null;
    }
    this.cdr.markForCheck();
  }

  private restoreSelectedPath(): void {
    if (this.currentValue === null) return;
    const roots: readonly (readonly MoeDropdownItem[])[] = [
      this.items,
      ...this.groups.map((group) => group.items),
    ];
    roots.forEach((items) => {
      const path = findDropdownPath(
        items,
        this.currentValue as MoeDropdownValue,
      );
      if (!path) return;
      path.slice(0, -1).forEach((item) => this.expandedIds.add(item.id));
    });
  }

  private selectItem(item: MoeDropdownLeaf): void {
    if (item.disabled || this.isDisabled) return;
    this.currentValue = item.value;
    this.onChange(item.value);
    this.onTouched();
    this.valueChange.emit(item.value);
    this.selectionChange.emit({ value: item.value, item });
    this.closeAndFocusTrigger();
  }

  private toggleItem(id: string): void {
    if (this.searchQuery.trim()) return; // Search paths are expanded temporarily.
    if (this.expandedIds.has(id)) this.expandedIds.delete(id);
    else this.expandedIds.add(id);
    this.rebuildView();
  }

  private handleNavigationKey(event: KeyboardEvent): boolean {
    if (this.isDisabled) return false;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        this.moveActive(event.key === 'ArrowDown' ? 1 : -1);
        return true;
      case 'Home':
      case 'End':
        event.preventDefault();
        if (!this.isOpen) this.open();
        this.activeKey =
          (event.key === 'Home'
            ? this.navigation[0]
            : this.navigation[this.navigation.length - 1]
          )?.key ?? null;
        this.scrollActiveIntoView();
        return true;
      case 'ArrowRight':
      case 'ArrowLeft':
        // While editing search text, the arrows must still move the caret.
        if (event.target instanceof HTMLInputElement) return false;
        if (!this.isOpen || !this.isTree) return false;
        event.preventDefault();
        this.handleHorizontalArrow(event.key === 'ArrowRight');
        return true;
      case 'Enter':
      case ' ':
        // Space must remain available for typing in the search field.
        if (event.key === ' ' && event.target instanceof HTMLInputElement)
          return false;
        event.preventDefault();
        if (!this.isOpen) this.open();
        else this.commitActive();
        return true;
      case 'Escape':
        if (!this.isOpen) return false;
        event.preventDefault();
        this.closeAndFocusTrigger();
        return true;
      case 'Tab':
        this.close();
        return false;
      default:
        return false;
    }
  }

  private moveActive(delta: 1 | -1): void {
    if (!this.isOpen) {
      this.open(delta);
      return;
    }
    const count = this.navigation.length;
    if (!count) return;
    const current = this.navigation.findIndex(
      (entry) => entry.key === this.activeKey,
    );
    const next =
      current < 0
        ? delta === 1
          ? 0
          : count - 1
        : (current + delta + count) % count;
    this.activeKey = this.navigation[next].key;
    this.scrollActiveIntoView();
  }

  private commitActive(): void {
    const current = this.navigation.find(
      (entry) => entry.key === this.activeKey,
    );
    if (!current) return;
    if (isDropdownParent(current.row.item))
      this.toggleItem(current.row.item.id);
    else if (isDropdownLeaf(current.row.item))
      this.selectItem(current.row.item);
  }

  private handleHorizontalArrow(right: boolean): void {
    const expanding = this.overlayDirection === 'rtl' ? !right : right;
    const current = this.navigation.find(
      (entry) => entry.key === this.activeKey,
    );
    if (!current) return;
    const parent = isDropdownParent(current.row.item) ? current.row : null;
    if (expanding) {
      if (!parent) return;
      if (!parent.expanded) {
        this.toggleItem(parent.item.id);
      } else {
        const child = this.navigation.find(
          (entry) => entry.parentKey === current.key,
        );
        if (child) this.activeKey = child.key;
      }
    } else if (parent?.expanded) {
      this.toggleItem(parent.item.id);
    } else if (current.parentKey) {
      this.activeKey = current.parentKey;
    }
    this.scrollActiveIntoView();
  }
  private normalizeCharacter(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .toLocaleLowerCase();
  }

  protected markTouched(): void {
    this.onTouched();
  }
  private focusTrigger(): void {
    this.elementRef.nativeElement
      .querySelector<HTMLButtonElement>('.moe-dropdown__trigger')
      ?.focus({ preventScroll: true });
  }

  /** Scroll only the dropdown panel, never the page behind the overlay. */
  private scrollActiveIntoView(align: 'start' | 'nearest' = 'nearest'): void {
    queueMicrotask(() => {
      if (!this.isOpen) return;
      const overlayElement = this.connectedOverlay?.overlayRef?.overlayElement;
      const panel = overlayElement?.querySelector<HTMLElement>(
        '.moe-dropdown__panel',
      );
      const id = this.activeOptionId;
      const row = id ? overlayElement?.ownerDocument.getElementById(id) : null;
      if (!panel || !row || !panel.contains(row)) return;

      const panelRect = panel.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      const search = panel.querySelector<HTMLElement>('.moe-dropdown__search');
      // The search field is sticky and must not cover the selected row.
      const topInset = (search?.getBoundingClientRect().height ?? 0) + 8;
      const above = rowRect.top - panelRect.top - topInset;
      const below = rowRect.bottom - panelRect.bottom + 4;

      if (align === 'start' || above < 0) {
        panel.scrollTop += above;
      } else if (below > 0) {
        panel.scrollTop += below;
      }
    });
  }

  private normalizeSearchValue(value: string): string {
    return Array.from(value.trim())
      .map((char) => this.normalizeCharacter(char))
      .join('');
  }

  private updateOverlayDirection(): void {
    const element = this.elementRef.nativeElement;
    this.overlayDirection =
      element.ownerDocument.defaultView?.getComputedStyle(element).direction ===
      'rtl'
        ? 'rtl'
        : 'ltr';
  }

  private startOverlayTracking(): void {
    if (this.overlayTracking) return;
    this.overlayTracking = true;
    this.document.addEventListener('scroll', this.documentScrollHandler, {
      capture: true,
      passive: true,
    });
  }
  private stopOverlayTracking(): void {
    if (this.overlayTracking) {
      this.overlayTracking = false;
      this.document.removeEventListener(
        'scroll',
        this.documentScrollHandler,
        true,
      );
    }
    this.triggerResizeObserver?.disconnect();
    this.triggerResizeObserver = null;
    const win = this.document.defaultView;
    if (win && this.overlayFrame !== null)
      win.cancelAnimationFrame(this.overlayFrame);
    this.overlayFrame = null;
    this.overlayWidthSyncPending = false;
  }
  private startTriggerResizeTracking(): void {
    if (this.triggerResizeObserver) return;
    const win = this.document.defaultView;
    const trigger = this.elementRef.nativeElement.querySelector<HTMLElement>(
      '.moe-dropdown__trigger',
    );
    if (!win?.ResizeObserver || !trigger) return;
    const observer = new win.ResizeObserver(() =>
      this.scheduleOverlayUpdate(true),
    );
    observer.observe(trigger);
    this.triggerResizeObserver = observer;
  }
  private scheduleOverlayUpdate(syncWidth = false): void {
    if (!this.isOpen) return;
    if (syncWidth) this.overlayWidthSyncPending = true;
    if (this.overlayFrame !== null) return;
    const win = this.document.defaultView;
    if (!win) return;
    this.overlayFrame = win.requestAnimationFrame(() => {
      this.overlayFrame = null;
      if (!this.isOpen) return;
      const needsWidth = this.overlayWidthSyncPending;
      this.overlayWidthSyncPending = false;
      if (needsWidth) this.syncOverlayWidth();
      this.updateOverlayPosition();
    });
  }
  private syncOverlayWidth(): void {
    const overlay = this.connectedOverlay;
    const win = this.document.defaultView;
    const trigger = this.elementRef.nativeElement.querySelector<HTMLElement>(
      '.moe-dropdown__trigger',
    );
    if (!overlay?.open || !win || !trigger) return;
    const width = trigger.getBoundingClientRect().width;
    if (width <= 0) return;
    const availableWidth = Math.max(0, win.innerWidth - 16);
    overlay.overlayRef.updateSize({ width: Math.min(width, availableWidth) });
  }
  private updateOverlayPosition(): void {
    const overlay = this.connectedOverlay;
    if (overlay?.open) overlay.overlayRef.updatePosition();
  }
}
