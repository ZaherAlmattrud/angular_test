import { DOCUMENT, NgTemplateOutlet } from '@angular/common';

import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  booleanAttribute,
  forwardRef,
  inject,
  viewChild,
} from '@angular/core';

import {
  CdkConnectedOverlay,
  Overlay,
  OverlayModule,
  type ConnectedPosition,
  type ScrollStrategy,
} from '@angular/cdk/overlay';

import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { NgIcon, provideIcons } from '@ng-icons/core';

import {
  tablerCheck,
  tablerChevronDown,
  tablerInfoCircle,
  tablerLoader2,
  tablerSearch,
  tablerX,
} from '@ng-icons/tabler-icons';

import type {
  MoeSelectOption,
  MoeSelectOptionGroup,
  MoeSelectSize,
  MoeSelectValue,
} from '../SelectTypes';

import { MoeTooltip } from '../tooltip/tooltip';

/* =========================================================
   Public types
   ========================================================= */

export type MoeMultiSelectValue = MoeSelectValue;

export type MoeMultiSelectSize = MoeSelectSize;

export type MoeMultiSelectOption = MoeSelectOption;

export type MoeMultiSelectOptionGroup = MoeSelectOptionGroup;

export interface MoeMultiSelectSelectionChange {
  readonly values: readonly MoeMultiSelectValue[];

  readonly option: MoeSelectOption;

  readonly selected: boolean;
}

/* =========================================================
   Internal types
   ========================================================= */

interface MoeMultiSelectLabelPart {
  readonly text: string;
  readonly highlighted: boolean;
}

interface NormalizedText {
  readonly text: string;
  readonly indexes: readonly number[];
}

/* =========================================================
   Constants
   ========================================================= */

let nextMultiSelectId = 0;

const MULTI_SELECT_POSITIONS: ConnectedPosition[] = [
  // Preferred: below, start aligned.
  {
    originX: 'start',
    originY: 'bottom',
    overlayX: 'start',
    overlayY: 'top',
    offsetY: 4,
  },

  // Horizontal fallback.
  {
    originX: 'end',
    originY: 'bottom',
    overlayX: 'end',
    overlayY: 'top',
    offsetY: 4,
  },

  // Vertical fallback.
  {
    originX: 'start',
    originY: 'top',
    overlayX: 'start',
    overlayY: 'bottom',
    offsetY: -4,
  },

  // Horizontal + vertical fallback.
  {
    originX: 'end',
    originY: 'top',
    overlayX: 'end',
    overlayY: 'bottom',
    offsetY: -4,
  },
];
/* =========================================================
   Input transforms
   ========================================================= */

function nullableNonNegativeIntegerAttribute(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

function positiveIntegerAttribute(value: unknown): number {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 10;
}

/* =========================================================
   Component
   ========================================================= */

@Component({
  selector: 'moe-multi-select',

  standalone: true,

  imports: [NgIcon, NgTemplateOutlet, OverlayModule, MoeTooltip],

  providers: [
    provideIcons({
      tablerCheck,
      tablerChevronDown,
      tablerInfoCircle,
      tablerLoader2,
      tablerSearch,
      tablerX,
    }),

    {
      provide: NG_VALUE_ACCESSOR,

      useExisting: forwardRef(() => MoeMultiSelect),

      multi: true,
    },
  ],

  host: {
    'data-moe-component': 'multi-select',

    '[class.moe-multi-select-host--full]': 'fullWidth',

    '[class.moe-multi-select-host--disabled]': 'isDisabled',
  },

  templateUrl: './multi-select.html',

  styleUrl: './multi-select.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoeMultiSelect implements ControlValueAccessor {
  /* =======================================================
     Dependencies
     ======================================================= */

  private readonly cdr = inject(ChangeDetectorRef);

  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly document = inject(DOCUMENT);

  private readonly destroyRef = inject(DestroyRef);

  private readonly overlay = inject(Overlay);

  /* =======================================================
     Overlay
     ======================================================= */

  protected readonly connectedOverlay =
    viewChild<CdkConnectedOverlay>('connectedOverlay');

  /**
   * Keep the popup open while arbitrary overflow containers scroll.
   *
   * The component listens to scroll events in capture phase and asks the
   * connected overlay to recalculate its position, so consuming applications
   * do not need to add `cdkScrollable` to their layouts.
   */
  protected readonly overlayScrollStrategy: ScrollStrategy =
    this.overlay.scrollStrategies.noop();

  private overlayTracking = false;

  private overlayFrame: number | null = null;

  private overlayWidthSyncPending = false;

  private triggerResizeObserver: ResizeObserver | null = null;

  private readonly documentScrollHandler = (): void => {
    this.scheduleOverlayUpdate();
  };

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.scheduleOverlayUpdate(true);
  }
  /* =======================================================
     General inputs
     ======================================================= */

  @Input()
  id: string | null = null;

  @Input()
  label: string | null = null;

  @Input()
  hint: string | null = null;

  @Input()
  errorMessage: string | null = null;

  @Input()
  name: string | null = null;

  @Input()
  size: MoeSelectSize = 'sm';

  @Input()
  placeholder = 'Select options';

  /* =======================================================
     Accessibility
     ======================================================= */

  @Input()
  ariaLabel: string | null = null;

  @Input()
  describedBy: string | null = null;

  /* =======================================================
     Data
     ======================================================= */

  @Input()
  options: readonly MoeSelectOption[] = [];

  @Input()
  groups: readonly MoeSelectOptionGroup[] = [];

  /* =======================================================
     State
     ======================================================= */

  @Input({
    transform: booleanAttribute,
  })
  invalid = false;

  @Input({
    transform: booleanAttribute,
  })
  disabled = false;

  @Input({
    transform: booleanAttribute,
  })
  loading = false;

  @Input({
    transform: booleanAttribute,
  })
  required = false;

  @Input({
    transform: booleanAttribute,
  })
  fullWidth = true;

  @Input({
    transform: booleanAttribute,
  })
  searchable = false;

  @Input({
    transform: nullableNonNegativeIntegerAttribute,
  })
  maxSelections: number | null = null;

  @Input({
    transform: positiveIntegerAttribute,
  })
  selectionCollapseThreshold = 10;

  /* =======================================================
     Text labels
     ======================================================= */

  @Input()
  emptyLabel = 'No options';

  @Input()
  searchPlaceholder = 'Search options...';

  @Input()
  searchAriaLabel = 'Search options';

  @Input()
  noResultsLabel = 'No matching results';

  @Input()
  selectedValuesLabel = 'Selected values';

  @Input()
  selectedCountLabel = 'selected';

  @Input()
  removeLabel = 'Remove';

  @Input()
  moreSelectedLabel = 'more';

  /* =======================================================
     Outputs
     ======================================================= */

  @Output()
  readonly valueChange = new EventEmitter<readonly MoeMultiSelectValue[]>();

  @Output()
  readonly selectionChange = new EventEmitter<MoeMultiSelectSelectionChange>();

  /* =======================================================
     Internal state
     ======================================================= */

  protected readonly generatedId = `moe-multi-select-${++nextMultiSelectId}`;

  protected currentValues: readonly MoeMultiSelectValue[] = [];

  protected isOpen = false;

  protected searchQuery = '';

  protected activeValue: MoeMultiSelectValue | null = null;

  protected overlayDirection: 'ltr' | 'rtl' = 'ltr';

  protected readonly overlayPositions = MULTI_SELECT_POSITIONS;

  private controlDisabled = false;

  private onChange: (values: readonly MoeMultiSelectValue[]) => void = () =>
    undefined;

  private onTouched: () => void = () => undefined;

  /* =======================================================
     Lifecycle
     ======================================================= */

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopOverlayTracking();
    });
  }

  /* =======================================================
     Optional standalone value API

     Do not combine [value] with
     formControl/formControlName.
     ======================================================= */

  @Input()
  set value(values: readonly MoeMultiSelectValue[] | null | undefined) {
    this.currentValues = this.uniqueValues(Array.isArray(values) ? values : []);

    this.activeValue = null;
  }

  get value(): readonly MoeMultiSelectValue[] {
    return this.currentValues;
  }

  /* =======================================================
     IDs
     ======================================================= */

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

  /* =======================================================
     ARIA description

     Error replaces hint.
     ======================================================= */

  protected get ariaDescribedBy(): string | null {
    const internalMessageId =
      this.invalid && this.errorMessage
        ? this.errorId
        : this.hint
          ? this.hintId
          : null;

    const ids = [this.describedBy, internalMessageId].filter(
      (id): id is string => Boolean(id),
    );

    return ids.length > 0 ? ids.join(' ') : null;
  }

  /* =======================================================
     State
     ======================================================= */

  protected get isDisabled(): boolean {
    return this.disabled || this.controlDisabled || this.loading;
  }

  protected get isPlaceholderVisible(): boolean {
    return this.selectedOptions.length === 0;
  }

  protected get displayLabel(): string {
    const selected = this.selectedOptions;

    if (selected.length === 0) {
      return this.placeholder;
    }

    if (selected.length === 1) {
      return selected[0].label;
    }

    return `${selected.length} ${this.selectedCountLabel}`;
  }

  /* =======================================================
     Selection presentation
     ======================================================= */

  protected get selectedOptions(): readonly MoeSelectOption[] {
    return this.currentValues
      .map((value) => this.findOption(value))
      .filter((option): option is MoeSelectOption => option !== null);
  }

  protected get displayedSelectedOptions(): readonly MoeSelectOption[] {
    const selected = this.selectedOptions;

    return selected.length > this.selectionCollapseThreshold
      ? selected.slice(-1)
      : selected;
  }

  protected get hiddenSelectedOptions(): readonly MoeSelectOption[] {
    const selected = this.selectedOptions;

    return selected.length > this.selectionCollapseThreshold
      ? selected.slice(0, -1)
      : [];
  }

  protected get selectionOverflowLabel(): string {
    return `+${this.hiddenSelectedOptions.length} ${this.moreSelectedLabel}`;
  }

  protected get selectionOverflowTooltip(): string {
    return this.hiddenSelectedOptions.map((option) => option.label).join('\n');
  }

  /* =======================================================
     Selection limit
     ======================================================= */

  protected get hasReachedSelectionLimit(): boolean {
    return (
      this.maxSelections !== null &&
      this.currentValues.length >= this.maxSelections
    );
  }

  /* =======================================================
     Visible data
     ======================================================= */

  protected get visibleOptions(): readonly MoeSelectOption[] {
    return this.options.filter(
      (option) => !option.hidden && this.matchesSearch(option.label),
    );
  }

  protected get visibleGroups(): readonly MoeSelectOptionGroup[] {
    return this.groups.filter(
      (group) => this.visibleGroupOptions(group).length > 0,
    );
  }

  protected get selectableOptions(): readonly MoeSelectOption[] {
    const groupOptions = this.visibleGroups.flatMap((group) =>
      this.visibleGroupOptions(group).filter(
        (option) => !this.isOptionDisabled(option, group.disabled === true),
      ),
    );

    const directOptions = this.visibleOptions.filter(
      (option) => !this.isOptionDisabled(option),
    );

    return [...groupOptions, ...directOptions];
  }

  protected get hasOptions(): boolean {
    return this.visibleOptions.length > 0 || this.visibleGroups.length > 0;
  }

  protected get activeOptionId(): string | null {
    if (!this.isOpen || this.activeValue === null) {
      return null;
    }

    const option = this.selectableOptions.find((item) =>
      this.valuesEqual(item.value, this.activeValue),
    );

    return option ? this.optionId(option) : null;
  }

  /* =======================================================
     CVA
     ======================================================= */

  writeValue(values: readonly MoeMultiSelectValue[] | null | undefined): void {
    this.currentValues = this.uniqueValues(Array.isArray(values) ? values : []);

    this.activeValue = null;

    this.cdr.markForCheck();
  }

  registerOnChange(fn: (values: readonly MoeMultiSelectValue[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.controlDisabled = isDisabled;

    if (isDisabled) {
      this.close();
    }

    this.cdr.markForCheck();
  }

  /* =======================================================
     Open / close
     ======================================================= */

  protected toggleOpen(): void {
    if (this.isDisabled) {
      return;
    }

    if (this.isOpen) {
      this.close();
      return;
    }

    this.open();
  }

  protected open(direction: 1 | -1 = 1): void {
    if (this.isDisabled) {
      return;
    }

    this.updateOverlayDirection();

    this.isOpen = true;

    const options = this.selectableOptions;

    const selected =
      options.find((option) =>
        this.currentValues.some((value) =>
          this.valuesEqual(value, option.value),
        ),
      ) ?? null;

    const fallback = direction === 1 ? options[0] : options[options.length - 1];

    const active = selected ?? fallback ?? null;

    this.activeValue = active?.value ?? null;

    this.cdr.markForCheck();
  }

  protected close(): void {
    if (!this.isOpen && !this.searchQuery && this.activeValue === null) {
      return;
    }

    this.stopOverlayTracking();

    this.isOpen = false;

    this.activeValue = null;

    this.searchQuery = '';

    this.cdr.markForCheck();
  }

  protected closeAndFocusTrigger(): void {
    this.close();

    queueMicrotask(() => this.focusTrigger());
  }

  /* =======================================================
     Overlay outside click
     ======================================================= */

  protected handleOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;

    if (!target) {
      return;
    }

    const trigger = this.elementRef.nativeElement.querySelector<HTMLElement>(
      '.moe-multi-select__trigger',
    );

    /*
     * Clicking our own trigger should be handled
     * by toggleOpen().
     *
     * Don't allow outside-click handling to
     * close the popup before the trigger handles
     * the same pointer interaction.
     */
    if (trigger?.contains(target)) {
      return;
    }

    /*
     * Outside click:
     *
     * close ONLY.
     *
     * Never restore focus here because the user
     * may be clicking another control.
     */
    this.close();
  }

  /* =======================================================
     Overlay keyboard
     ======================================================= */

  protected handleOverlayKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    /*
     * Keyboard dismissal should return focus
     * to the originating trigger.
     */
    this.closeAndFocusTrigger();
  }

  /* =======================================================
     Overlay lifecycle / tracking
     ======================================================= */

  protected onOverlayAttach(): void {
    this.startOverlayTracking();
    this.startTriggerResizeTracking();

    // Let the panel render before measuring the final trigger width/position.
    queueMicrotask(() => {
      this.syncOverlayWidth();
      this.updateOverlayPosition();
    });
  }

  protected onOverlayDetach(): void {
    this.stopOverlayTracking();

    if (this.isOpen) {
      this.close();
    }
  }

  private startOverlayTracking(): void {
    if (this.overlayTracking) {
      return;
    }

    this.overlayTracking = true;

    /*
     * Scroll does not bubble normally. Capture phase lets this component hear
     * scrolling from arbitrary overflow:auto / overflow:scroll ancestors.
     */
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

    this.stopTriggerResizeTracking();

    const window = this.document.defaultView;

    if (window && this.overlayFrame !== null) {
      window.cancelAnimationFrame(this.overlayFrame);
      this.overlayFrame = null;
    }

    this.overlayWidthSyncPending = false;
  }

  private startTriggerResizeTracking(): void {
    if (this.triggerResizeObserver) {
      return;
    }

    const window = this.document.defaultView;
    const ResizeObserverCtor = window?.ResizeObserver;

    if (!ResizeObserverCtor) {
      return;
    }

    const trigger = this.elementRef.nativeElement.querySelector<HTMLElement>(
      '.moe-multi-select__trigger',
    );

    if (!trigger) {
      return;
    }

    this.triggerResizeObserver = new ResizeObserverCtor(() => {
      this.scheduleOverlayUpdate(true);
    });

    this.triggerResizeObserver.observe(trigger);
  }

  private stopTriggerResizeTracking(): void {
    this.triggerResizeObserver?.disconnect();
    this.triggerResizeObserver = null;
  }

  private scheduleOverlayUpdate(syncWidth = false): void {
    if (!this.isOpen) {
      return;
    }

    if (syncWidth) {
      this.overlayWidthSyncPending = true;
    }

    if (this.overlayFrame !== null) {
      return;
    }

    const window = this.document.defaultView;

    if (!window) {
      return;
    }

    this.overlayFrame = window.requestAnimationFrame(() => {
      this.overlayFrame = null;

      const shouldSyncWidth = this.overlayWidthSyncPending;
      this.overlayWidthSyncPending = false;

      if (shouldSyncWidth) {
        this.syncOverlayWidth();
      }

      this.updateOverlayPosition();
    });
  }

  private syncOverlayWidth(): void {
    const overlay = this.connectedOverlay();

    if (!overlay || !overlay.open) {
      return;
    }

    const trigger = this.elementRef.nativeElement.querySelector<HTMLElement>(
      '.moe-multi-select__trigger',
    );

    if (!trigger) {
      return;
    }

    const width = trigger.getBoundingClientRect().width;

    if (width > 0) {
      overlay.overlayRef.updateSize({ width });
    }
  }

  private updateOverlayPosition(): void {
    const overlay = this.connectedOverlay();

    if (!overlay || !overlay.open) {
      return;
    }

    overlay.overlayRef.updatePosition();
  }

  /* =======================================================
     Selection
     ======================================================= */

  protected toggleOption(
    option: MoeSelectOption,

    groupDisabled = false,
  ): void {
    if (option.disabled || groupDisabled || this.isDisabled) {
      return;
    }

    const currentlySelected = this.isSelected(option);

    if (!currentlySelected && this.hasReachedSelectionLimit) {
      return;
    }

    const nextValues = currentlySelected
      ? this.currentValues.filter(
          (value) => !this.valuesEqual(value, option.value),
        )
      : [...this.currentValues, option.value];

    this.updateValues(nextValues);

    this.activeValue = option.value;

    this.selectionChange.emit({
      values: this.currentValues,

      option,

      selected: !currentlySelected,
    });

    /*
     * MultiSelect stays open after selection.
     */
    this.onTouched();
  }

  protected removeOption(
    option: MoeSelectOption,

    event: Event,
  ): void {
    event.stopPropagation();

    if (this.isDisabled) {
      return;
    }

    if (!this.isSelected(option)) {
      return;
    }

    this.updateValues(
      this.currentValues.filter(
        (value) => !this.valuesEqual(value, option.value),
      ),
    );

    this.selectionChange.emit({
      values: this.currentValues,

      option,

      selected: false,
    });

    this.onTouched();
  }

  protected isSelected(option: MoeSelectOption): boolean {
    return this.currentValues.some((value) =>
      this.valuesEqual(value, option.value),
    );
  }

  protected isOptionDisabled(
    option: MoeSelectOption,

    groupDisabled = false,
  ): boolean {
    return (
      option.disabled === true ||
      groupDisabled ||
      (!this.isSelected(option) && this.hasReachedSelectionLimit)
    );
  }

  protected isActive(option: MoeSelectOption): boolean {
    return this.valuesEqual(option.value, this.activeValue);
  }

  protected setActiveOption(
    option: MoeSelectOption,

    groupDisabled = false,
  ): void {
    if (this.isOptionDisabled(option, groupDisabled)) {
      return;
    }

    this.activeValue = option.value;
  }

  protected optionId(option: MoeSelectOption): string {
    return `${this.triggerId}-option-${this.optionKey(option.value)}`;
  }

  /* =======================================================
     Groups
     ======================================================= */

  protected visibleGroupOptions(
    group: MoeSelectOptionGroup,
  ): readonly MoeSelectOption[] {
    return group.options.filter(
      (option) => !option.hidden && this.matchesSearch(option.label),
    );
  }

  /* =======================================================
     Search
     ======================================================= */

  protected onSearch(event: Event): void {
    this.searchQuery = (event.target as HTMLInputElement).value;

    /*
     * Let the next ArrowUp / ArrowDown
     * choose the first visible result.
     */
    this.activeValue = null;

    this.cdr.markForCheck();
  }

  protected handleSearchKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        event.stopPropagation();

        this.moveActiveOption(1);

        break;

      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();

        this.moveActiveOption(-1);

        break;

      case 'Enter':
        event.preventDefault();
        event.stopPropagation();

        this.commitActiveOption();

        break;

      case 'Escape':
        event.preventDefault();
        event.stopPropagation();

        this.closeAndFocusTrigger();

        break;

      case 'Tab':
        /*
         * Allow normal Tab behavior,
         * simply remove the popup.
         */
        this.close();

        break;

      default:
        /*
         * Prevent text-entry keyboard events
         * from reaching the combobox trigger.
         */
        event.stopPropagation();

        break;
    }
  }

  protected optionLabelParts(
    label: string,
  ): readonly MoeMultiSelectLabelPart[] {
    const query = this.normalizeSearchValue(this.searchQuery);

    if (!query) {
      return [
        {
          text: label,

          highlighted: false,
        },
      ];
    }

    const chars = Array.from(label);

    const normalized = this.normalizeWithIndexes(label);

    const matchIndex = normalized.text.indexOf(query);

    if (matchIndex < 0) {
      return [
        {
          text: label,

          highlighted: false,
        },
      ];
    }

    const firstSourceIndex = normalized.indexes[matchIndex];

    const lastNormalizedIndex = matchIndex + query.length - 1;

    const lastSourceIndex = normalized.indexes[lastNormalizedIndex];

    if (firstSourceIndex === undefined || lastSourceIndex === undefined) {
      return [
        {
          text: label,

          highlighted: false,
        },
      ];
    }

    const matchEnd = lastSourceIndex + 1;

    const parts: MoeMultiSelectLabelPart[] = [];

    if (firstSourceIndex > 0) {
      parts.push({
        text: chars.slice(0, firstSourceIndex).join(''),

        highlighted: false,
      });
    }

    parts.push({
      text: chars.slice(firstSourceIndex, matchEnd).join(''),

      highlighted: true,
    });

    if (matchEnd < chars.length) {
      parts.push({
        text: chars.slice(matchEnd).join(''),

        highlighted: false,
      });
    }

    return parts;
  }

  private matchesSearch(label: string): boolean {
    const query = this.normalizeSearchValue(this.searchQuery);

    if (!query) {
      return true;
    }

    return this.normalizeSearchValue(label).includes(query);
  }

  private normalizeSearchValue(value: string): string {
    return this.normalizeWithIndexes(value.trim()).text;
  }

  private normalizeWithIndexes(value: string): NormalizedText {
    const chars = Array.from(value);

    let text = '';

    const indexes: number[] = [];

    chars.forEach((char, sourceIndex) => {
      const normalized = this.normalizeCharacter(char);

      for (const normalizedChar of normalized) {
        text += normalizedChar;

        indexes.push(sourceIndex);
      }
    });

    return {
      text,
      indexes,
    };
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

  /* =======================================================
     Keyboard
     ======================================================= */

  protected handleKeydown(event: KeyboardEvent): void {
    if (this.isDisabled) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();

        this.moveActiveOption(1);

        break;

      case 'ArrowUp':
        event.preventDefault();

        this.moveActiveOption(-1);

        break;

      case 'Home':
        event.preventDefault();

        this.activateByIndex(0);

        break;

      case 'End':
        event.preventDefault();

        this.activateByIndex(this.selectableOptions.length - 1);

        break;

      case 'Enter':
      case ' ':
        event.preventDefault();

        this.commitActiveOption();

        break;

      case 'Escape':
        if (this.isOpen) {
          event.preventDefault();

          this.closeAndFocusTrigger();
        }

        break;

      case 'Tab':
        /*
         * Let the browser continue
         * normal focus movement.
         */
        this.close();

        break;
    }
  }

  private moveActiveOption(direction: 1 | -1): void {
    const options = this.selectableOptions;

    if (options.length === 0) {
      return;
    }

    if (!this.isOpen) {
      this.open(direction);

      return;
    }

    const currentIndex = options.findIndex((option) =>
      this.valuesEqual(option.value, this.activeValue),
    );

    if (currentIndex < 0) {
      this.activeValue =
        direction === 1 ? options[0].value : options[options.length - 1].value;

      return;
    }

    const nextIndex =
      (currentIndex + direction + options.length) % options.length;

    this.activeValue = options[nextIndex].value;
  }

  private activateByIndex(index: number): void {
    const option = this.selectableOptions[index];

    if (!option) {
      return;
    }

    if (!this.isOpen) {
      this.open();
    }

    this.activeValue = option.value;
  }

  private commitActiveOption(): void {
    if (!this.isOpen) {
      this.open();

      return;
    }

    if (this.activeValue === null) {
      return;
    }

    const option = this.selectableOptions.find((item) =>
      this.valuesEqual(item.value, this.activeValue),
    );

    if (!option) {
      return;
    }

    this.toggleOption(option);
  }

  /* =======================================================
     Touch
     ======================================================= */

  protected markTouched(): void {
    this.onTouched();
  }

  /* =======================================================
     Value helpers
     ======================================================= */

  private updateValues(values: readonly MoeMultiSelectValue[]): void {
    this.currentValues = this.uniqueValues(values);

    this.onChange(this.currentValues);

    this.valueChange.emit(this.currentValues);

    this.cdr.markForCheck();
  }

  private uniqueValues(
    values: readonly MoeMultiSelectValue[],
  ): readonly MoeMultiSelectValue[] {
    const seen = new Set<MoeMultiSelectValue>();

    const result: MoeMultiSelectValue[] = [];

    for (const value of values) {
      if (seen.has(value)) {
        continue;
      }

      seen.add(value);

      result.push(value);
    }

    return result;
  }

  private findOption(value: MoeMultiSelectValue): MoeSelectOption | null {
    const directOption = this.options.find((option) =>
      this.valuesEqual(option.value, value),
    );

    if (directOption) {
      return directOption;
    }

    for (const group of this.groups) {
      const groupOption = group.options.find((option) =>
        this.valuesEqual(option.value, value),
      );

      if (groupOption) {
        return groupOption;
      }
    }

    return null;
  }

  private valuesEqual(
    left: MoeMultiSelectValue | null,

    right: MoeMultiSelectValue | null,
  ): boolean {
    return Object.is(left, right);
  }

  private optionKey(value: MoeMultiSelectValue): string {
    const type = typeof value === 'number' ? 'number' : 'string';

    const encoded = encodeURIComponent(String(value)).replace(/%/g, '_');

    return `${type}-${encoded}`;
  }

  /* =======================================================
     Focus
     ======================================================= */

  private focusTrigger(): void {
    this.elementRef.nativeElement
      .querySelector<HTMLButtonElement>('.moe-multi-select__trigger')
      ?.focus({ preventScroll: true });
  }

  /* =======================================================
     Overlay direction
     ======================================================= */

  private updateOverlayDirection(): void {
    const view = this.elementRef.nativeElement.ownerDocument.defaultView;

    this.overlayDirection =
      view?.getComputedStyle(this.elementRef.nativeElement).direction === 'rtl'
        ? 'rtl'
        : 'ltr';
  }
}
