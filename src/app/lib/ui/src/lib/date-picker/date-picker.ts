import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  booleanAttribute,
  forwardRef,
  inject,
} from '@angular/core';
import { BidiModule } from '@angular/cdk/bidi';
import {
  CdkConnectedOverlay,
  Overlay,
  OverlayModule,
  type ConnectedPosition,
} from '@angular/cdk/overlay';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  tablerCalendar,
  tablerCheck,
  tablerChevronDown,
  tablerChevronLeft,
  tablerChevronRight,
  tablerX,
} from '@ng-icons/tabler-icons';

/* =========================================================
   Public types
   ========================================================= */

export type MoeDatePickerSize = 'sm' | 'md' | 'lg';

export type MoeDatePickerDirection = 'ltr' | 'rtl';

export type MoeDatePickerSelectionMode = 'date' | 'year';

export type MoeDateLike = Date | string | null | undefined;

export interface MoeDatePickerLabels {
  readonly datePlaceholder: string;
  readonly yearPlaceholder: string;

  readonly dialog: string;
  readonly openCalendar: string;
  readonly clear: string;

  readonly previousMonth: string;
  readonly nextMonth: string;

  readonly selectMonth: string;
  readonly selectYear: string;

  readonly today: string;
}

/* =========================================================
   Internal types
   ========================================================= */

type CalendarPeriod = 'month' | 'year';

interface CalendarDay {
  readonly date: Date;
  readonly iso: string;
  readonly number: string;
  readonly ariaLabel: string;

  readonly inCurrentMonth: boolean;
  readonly isToday: boolean;
  readonly isSelected: boolean;
  readonly disabled: boolean;
}

interface CalendarMonthOption {
  readonly value: number;
  readonly label: string;
  readonly disabled: boolean;
}

interface CalendarYearOption {
  readonly value: number;
  readonly label: string;
}

/* =========================================================
   Constants
   ========================================================= */

const DAYS_IN_CALENDAR_VIEW = 42;
const DAYS_IN_WEEK = 7;

const DEFAULT_PAST_YEAR_COUNT = 100;
const DEFAULT_FUTURE_YEAR_COUNT = 10;

const DEFAULT_LABELS: MoeDatePickerLabels = {
  datePlaceholder: 'Select date',

  yearPlaceholder: 'Select year',

  dialog: 'Choose date',

  openCalendar: 'Open calendar',

  clear: 'Clear',

  previousMonth: 'Previous month',

  nextMonth: 'Next month',

  selectMonth: 'Select month',

  selectYear: 'Select year',

  today: 'Today',
};

const DEFAULT_DISPLAY_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
};

/*
 * Keep mutable because CDK expects
 * ConnectedPosition[] rather than
 * readonly ConnectedPosition[].
 */
const DATE_PICKER_POSITIONS: ConnectedPosition[] = [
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
];

let nextDatePickerId = 0;

/* =========================================================
   Component
   ========================================================= */

@Component({
  selector: 'moe-date-picker',

  standalone: true,

  imports: [BidiModule, OverlayModule, NgIcon],

  providers: [
    provideIcons({
      tablerCalendar,
      tablerCheck,
      tablerChevronDown,
      tablerChevronLeft,
      tablerChevronRight,
      tablerX,
    }),

    {
      provide: NG_VALUE_ACCESSOR,

      useExisting: forwardRef(() => MoeDatePicker),

      multi: true,
    },
  ],

  host: {
    'data-moe-component': 'date-picker',

    '[attr.dir]': 'direction',

    '[class.moe-date-picker-host--invalid]': 'invalid',

    '[class.moe-date-picker-host--disabled]': 'isDisabled',
  },

  templateUrl: './date-picker.html',

  styleUrl: './date-picker.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoeDatePicker implements ControlValueAccessor, OnDestroy {
  /* =======================================================
     Dependencies
     ======================================================= */

  private readonly cdr = inject(ChangeDetectorRef);

  private readonly document = inject(DOCUMENT);

  private readonly overlay = inject(Overlay);

  /**
   * Keep the calendar open while the page or any overflow container scrolls.
   * We reposition the connected overlay ourselves so consumers do not need
   * to mark their scroll containers with `cdkScrollable`.
   */
  protected readonly overlayScrollStrategy =
    this.overlay.scrollStrategies.noop();

  private overlayTracking = false;

  private overlayFrame: number | null = null;

  private readonly documentScrollHandler = (): void => {
    this.scheduleOverlayPositionUpdate();
  };

  private readonly windowResizeHandler = (): void => {
    this.scheduleOverlayPositionUpdate();
  };

  @ViewChild(CdkConnectedOverlay)
  private connectedOverlay?: CdkConnectedOverlay;

  /* =======================================================
     Element refs
     ======================================================= */

  @ViewChild('dateInput')
  private dateInput?: ElementRef<HTMLInputElement>;

  @ViewChild('calendarPanel')
  private calendarPanel?: ElementRef<HTMLElement>;

  /* =======================================================
     Controlled value
     ======================================================= */

  @Input()
  set value(value: MoeDateLike) {
    this.writeValue(value ?? null);
  }

  @Output()
  readonly valueChange = new EventEmitter<string | null>();

  /* =======================================================
     Field configuration
     ======================================================= */

  @Input()
  id: string | null = null;

  @Input()
  name: string | null = null;

  @Input()
  label: string | null = null;

  @Input()
  hint: string | null = null;

  @Input()
  errorMessage: string | null = null;

  @Input()
  placeholder: string | null = null;

  @Input()
  size: MoeDatePickerSize = 'md';

  @Input()
  direction: MoeDatePickerDirection = 'ltr';

  @Input()
  selectionMode: MoeDatePickerSelectionMode = 'date';

  /* =======================================================
     Locale
     ======================================================= */

  private localeValue = 'en-US';

  @Input()
  set locale(value: string) {
    const next = value?.trim() || 'en-US';

    if (next === this.localeValue) {
      return;
    }

    this.localeValue = next;

    this.resetFormatters();

    this.cdr.markForCheck();
  }

  get locale(): string {
    return this.localeValue;
  }

  private labelsValue: MoeDatePickerLabels = {
    ...DEFAULT_LABELS,
  };

  @Input()
  set labels(value: Partial<MoeDatePickerLabels> | null | undefined) {
    this.labelsValue = {
      ...DEFAULT_LABELS,
      ...(value ?? {}),
    };

    this.cdr.markForCheck();
  }

  protected get text(): MoeDatePickerLabels {
    return this.labelsValue;
  }

  private displayOptionsValue: Intl.DateTimeFormatOptions = {
    ...DEFAULT_DISPLAY_OPTIONS,
  };

  @Input()
  set displayOptions(value: Intl.DateTimeFormatOptions | null | undefined) {
    this.displayOptionsValue = {
      ...DEFAULT_DISPLAY_OPTIONS,
      ...(value ?? {}),
    };

    this.displayFormatter = undefined;

    this.cdr.markForCheck();
  }

  get displayOptions(): Intl.DateTimeFormatOptions {
    return this.displayOptionsValue;
  }

  /* =======================================================
     Date constraints
     ======================================================= */

  private minValue: MoeDateLike = null;

  private maxValue: MoeDateLike = null;

  private minDate: Date | null = null;

  private maxDate: Date | null = null;

  @Input()
  set min(value: MoeDateLike) {
    this.minValue = value;

    this.minDate = coerceBoundaryDate(value, 'min');

    this.cdr.markForCheck();
  }

  get min(): MoeDateLike {
    return this.minValue;
  }

  @Input()
  set max(value: MoeDateLike) {
    this.maxValue = value;

    this.maxDate = coerceBoundaryDate(value, 'max');

    this.cdr.markForCheck();
  }

  get max(): MoeDateLike {
    return this.maxValue;
  }

  @Input()
  weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0;

  /* =======================================================
     Accessibility
     ======================================================= */

  @Input()
  ariaLabel: string | null = null;

  @Input()
  describedBy: string | null = null;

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
  readonly = false;

  @Input({
    transform: booleanAttribute,
  })
  required = false;

  @Input({
    transform: booleanAttribute,
  })
  clearable = true;

  /* =======================================================
     Internal state
     ======================================================= */

  protected readonly generatedId = `moe-date-picker-${++nextDatePickerId}`;

  protected selectedDate: Date | null = null;

  protected viewDate = startOfMonth(today());

  protected opened = false;

  protected periodMenu: CalendarPeriod | null = null;

  protected readonly overlayPositions = DATE_PICKER_POSITIONS;

  private formControlDisabled = false;

  private onChange: (value: string | null) => void = () => undefined;

  private onTouched: () => void = () => undefined;

  /* =======================================================
     Cached Intl formatters
     ======================================================= */

  private displayFormatter?: Intl.DateTimeFormat;

  private dayNumberFormatter?: Intl.NumberFormat;

  private yearNumberFormatter?: Intl.NumberFormat;

  private dayAriaFormatter?: Intl.DateTimeFormat;

  private monthFormatter?: Intl.DateTimeFormat;

  private monthTitleFormatter?: Intl.DateTimeFormat;

  private weekdayFormatter?: Intl.DateTimeFormat;

  /* =======================================================
     IDs
     ======================================================= */

  protected get inputId(): string {
    return this.id ?? this.generatedId;
  }

  protected get calendarId(): string {
    return `${this.inputId}-calendar`;
  }

  protected get hintId(): string {
    return `${this.inputId}-hint`;
  }

  protected get errorId(): string {
    return `${this.inputId}-error`;
  }

  /* =======================================================
     Derived state
     ======================================================= */

  protected get isDisabled(): boolean {
    return this.disabled || this.formControlDisabled;
  }

  protected get ariaDescribedBy(): string | null {
    const ids = [
      this.describedBy,

      this.invalid && this.errorMessage
        ? this.errorId
        : this.hint
          ? this.hintId
          : null,
    ].filter((id): id is string => Boolean(id));

    return ids.length ? ids.join(' ') : null;
  }

  protected get resolvedPlaceholder(): string {
    return (
      this.placeholder ??
      (this.selectionMode === 'year'
        ? this.text.yearPlaceholder
        : this.text.datePlaceholder)
    );
  }

  protected get resolvedDialogAriaLabel(): string {
    return this.selectionMode === 'year'
      ? this.text.selectYear
      : this.text.dialog;
  }

  protected get displayValue(): string {
    if (!this.selectedDate) {
      return '';
    }

    if (this.selectionMode === 'year') {
      return this.getYearNumberFormatter().format(
        this.selectedDate.getFullYear(),
      );
    }

    return this.getDisplayFormatter().format(this.selectedDate);
  }

  protected get monthTitle(): string {
    return this.getMonthTitleFormatter().format(this.viewDate);
  }

  protected get viewMonth(): number {
    return this.viewDate.getMonth();
  }

  protected get viewYear(): number {
    return this.viewDate.getFullYear();
  }

  protected get viewMonthLabel(): string {
    return this.getMonthFormatter().format(this.viewDate);
  }

  protected get viewYearLabel(): string {
    return this.getYearNumberFormatter().format(this.viewYear);
  }

  /* =======================================================
     Month options
     ======================================================= */

  protected get monthOptions(): readonly CalendarMonthOption[] {
    const formatter = this.getMonthFormatter();

    return Array.from(
      {
        length: 12,
      },
      (_, month) => {
        const monthDate = new Date(this.viewYear, month, 1, 12);

        return {
          value: month,

          label: formatter.format(monthDate),

          disabled: !this.isMonthAvailable(monthDate),
        };
      },
    );
  }

  /* =======================================================
     Year options
     ======================================================= */

  protected get yearOptions(): readonly CalendarYearOption[] {
    const currentYear = today().getFullYear();

    const firstYear =
      this.minDate?.getFullYear() ??
      Math.min(this.viewYear, currentYear - DEFAULT_PAST_YEAR_COUNT);

    const lastYear =
      this.maxDate?.getFullYear() ??
      Math.max(this.viewYear, currentYear + DEFAULT_FUTURE_YEAR_COUNT);

    const formatter = this.getYearNumberFormatter();

    return Array.from(
      {
        length: Math.max(0, lastYear - firstYear + 1),
      },
      (_, index) => {
        const year = firstYear + index;

        return {
          value: year,

          label: formatter.format(year),
        };
      },
    );
  }

  /* =======================================================
     Weekdays
     ======================================================= */

  protected get weekdayLabels(): readonly string[] {
    const sunday = new Date(2024, 0, 7, 12);

    const formatter = this.getWeekdayFormatter();

    return Array.from(
      {
        length: DAYS_IN_WEEK,
      },
      (_, index) => {
        const offset = (this.weekStartsOn + index) % DAYS_IN_WEEK;

        return formatter.format(addDays(sunday, offset));
      },
    );
  }

  /* =======================================================
     Calendar days
     ======================================================= */

  protected get calendarDays(): readonly CalendarDay[] {
    const firstOfMonth = startOfMonth(this.viewDate);

    const leadingDays =
      (firstOfMonth.getDay() - this.weekStartsOn + DAYS_IN_WEEK) % DAYS_IN_WEEK;

    const gridStart = addDays(firstOfMonth, -leadingDays);

    const min = this.minDate;

    const max = this.maxDate;

    const currentToday = today();

    const numberFormatter = this.getDayNumberFormatter();

    const ariaFormatter = this.getDayAriaFormatter();

    const currentMonth = this.viewMonth;

    const currentYear = this.viewYear;

    return Array.from(
      {
        length: DAYS_IN_CALENDAR_VIEW,
      },
      (_, index) => {
        const date = addDays(gridStart, index);

        return {
          date,

          iso: formatIsoDate(date),

          number: numberFormatter.format(date.getDate()),

          ariaLabel: ariaFormatter.format(date),

          inCurrentMonth:
            date.getMonth() === currentMonth &&
            date.getFullYear() === currentYear,

          isToday: isSameDay(date, currentToday),

          isSelected: Boolean(
            this.selectedDate && isSameDay(date, this.selectedDate),
          ),

          disabled: isOutsideRange(date, min, max),
        };
      },
    );
  }

  protected get todayDisabled(): boolean {
    return this.isDateDisabled(today());
  }

  /* =======================================================
     Lifecycle
     ======================================================= */

  ngOnDestroy(): void {
    this.stopOverlayTracking();
  }

  /* =======================================================
     CVA
     ======================================================= */

  writeValue(value: string | Date | null): void {
    const parsed = coerceDate(value);

    this.selectedDate = parsed;

    if (parsed) {
      this.viewDate = startOfMonth(parsed);
    }

    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formControlDisabled = disabled;

    if (disabled) {
      this.stopOverlayTracking();

      this.opened = false;

      this.periodMenu = null;
    }

    this.cdr.markForCheck();
  }

  /* =======================================================
     Open / close
     ======================================================= */
  protected openCalendar(): void {
    if (this.isDisabled || this.readonly || this.opened) {
      return;
    }

    this.viewDate = startOfMonth(this.resolveInitialViewDate());

    this.periodMenu = null;

    this.opened = true;

    this.cdr.markForCheck();
  }
  @HostListener('click', ['$event'])
  protected handleHostClick(event: MouseEvent): void {
    const target = event.target;

    if (!(target instanceof Element)) {
      return;
    }

    const control = this.dateInput?.nativeElement.closest<HTMLElement>(
      '.moe-date-picker__control',
    );

    if (!control?.contains(target)) {
      return;
    }

    // Clear/calendar buttons own their own click behavior.
    if (target.closest('button')) {
      return;
    }

    this.openCalendar();
  }
  protected toggleCalendar(event: MouseEvent): void {
    event.stopPropagation();

    if (this.opened) {
      this.closeCalendar();

      return;
    }

    this.openCalendar();
  }

  protected closeCalendar(restoreFocus = true): void {
    if (!this.opened) {
      return;
    }

    this.stopOverlayTracking();

    this.opened = false;

    this.periodMenu = null;

    this.onTouched();

    const overlayRef = this.connectedOverlay?.overlayRef;
    if (overlayRef?.hasAttached()) overlayRef.detach();

    this.cdr.markForCheck();

    if (restoreFocus) {
      queueMicrotask(() => {
        if (!this.opened) {
          this.dateInput?.nativeElement.focus({ preventScroll: true });
        }
      });
    }
  }

  /* =======================================================
     Overlay attach
     ======================================================= */

  protected handleOverlayAttached(): void {
    this.startOverlayTracking();

    queueMicrotask(() => {
      if (!this.opened) return;
      if (this.selectionMode === 'year') {
        this.focusCalendarYear(
          this.selectedDate?.getFullYear() ?? this.viewYear,
        );

        return;
      }

      this.focusCalendarDate(this.selectedDate ?? today());
    });
  }

  /* =======================================================
     Overlay detached
     ======================================================= */

  protected handleOverlayDetached(): void {
    this.stopOverlayTracking();

    if (!this.opened) {
      return;
    }

    this.opened = false;

    this.periodMenu = null;

    this.cdr.markForCheck();
  }

  /* =======================================================
     Overlay position tracking
     ======================================================= */

  private startOverlayTracking(): void {
    if (this.overlayTracking) {
      return;
    }

    const window = this.document.defaultView;

    if (!window) {
      return;
    }

    this.overlayTracking = true;

    this.document.addEventListener('scroll', this.documentScrollHandler, {
      capture: true,
      passive: true,
    });

    window.addEventListener('resize', this.windowResizeHandler, {
      passive: true,
    });
  }

  private stopOverlayTracking(): void {
    if (!this.overlayTracking && this.overlayFrame === null) {
      return;
    }

    this.overlayTracking = false;

    this.document.removeEventListener(
      'scroll',
      this.documentScrollHandler,
      true,
    );

    const window = this.document.defaultView;

    window?.removeEventListener('resize', this.windowResizeHandler);

    if (window && this.overlayFrame !== null) {
      window.cancelAnimationFrame(this.overlayFrame);
    }

    this.overlayFrame = null;
  }

  private scheduleOverlayPositionUpdate(): void {
    if (!this.opened || this.overlayFrame !== null) {
      return;
    }

    const window = this.document.defaultView;

    if (!window) {
      return;
    }

    this.overlayFrame = window.requestAnimationFrame(() => {
      this.overlayFrame = null;

      const connectedOverlay = this.connectedOverlay;

      if (!this.opened || !connectedOverlay?.open) {
        return;
      }

      connectedOverlay.overlayRef.updatePosition();
    });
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
     * If an internal month/year popup is open,
     * Escape closes that first rather than
     * dismissing the entire DatePicker.
     */
    if (this.periodMenu) {
      this.closePeriodMenu(true);

      return;
    }

    /*
     * Keyboard dismissal:
     * close and return focus to input.
     */
    this.closeCalendar(true);
  }

  /* =======================================================
     Outside click
     ======================================================= */

  protected handleOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;

    if (!target) {
      return;
    }

    const control = this.dateInput?.nativeElement.closest(
      '.moe-date-picker__control',
    );

    /*
     * A click on our own field/calendar button
     * should be handled by the field itself.
     *
     * Do not treat it as an outside click.
     */
    if (control?.contains(target)) {
      return;
    }

    /*
     * IMPORTANT:
     *
     * Pointer dismissal must NOT return focus
     * to the DatePicker.
     *
     * The user may be clicking:
     *
     * - another DatePicker
     * - Dropdown
     * - MultiSelect
     * - ActionMenu
     * - Input
     * - Button
     *
     * Restoring old focus here would steal focus
     * from that new interaction.
     */
    this.closeCalendar(false);
  }

  /* =======================================================
     Trigger keyboard
     ======================================================= */

  protected handleTriggerKeydown(event: KeyboardEvent): void {
    if (this.isDisabled || this.readonly) {
      return;
    }

    if (
      event.key === 'Enter' ||
      event.key === ' ' ||
      event.key === 'ArrowDown'
    ) {
      event.preventDefault();

      this.openCalendar();

      return;
    }

    if (event.key === 'Escape' && this.opened) {
      event.preventDefault();

      this.closeCalendar(true);
    }
  }

  /* =======================================================
     Calendar navigation
     ======================================================= */

  protected changeMonth(offset: number): void {
    if (!this.canNavigateMonth(offset)) {
      return;
    }

    this.periodMenu = null;

    this.viewDate = addMonths(this.viewDate, offset);

    this.cdr.markForCheck();

    queueMicrotask(() => this.focusFirstAvailableDate());
  }

  protected canNavigateMonth(offset: number): boolean {
    return this.isMonthAvailable(addMonths(this.viewDate, offset));
  }

  /* =======================================================
     Period menus
     ======================================================= */

  protected togglePeriodMenu(period: CalendarPeriod): void {
    if (this.periodMenu === period) {
      this.closePeriodMenu();

      return;
    }

    this.openPeriodMenu(period);
  }

  protected handlePeriodTriggerKeydown(
    event: KeyboardEvent,

    period: CalendarPeriod,
  ): void {
    if (
      event.key === 'Enter' ||
      event.key === ' ' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp'
    ) {
      event.preventDefault();
      event.stopPropagation();

      this.openPeriodMenu(period);

      return;
    }

    if (event.key === 'Escape' && this.periodMenu) {
      event.preventDefault();
      event.stopPropagation();

      this.closePeriodMenu();
    }
  }

  protected handlePeriodOptionKeydown(
    event: KeyboardEvent,

    period: CalendarPeriod,

    value: number,
  ): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();

      this.closePeriodMenu();

      return;
    }

    if (event.key === 'Tab') {
      /*
       * Allow browser focus movement.
       * Remove only the small internal menu.
       */
      this.periodMenu = null;

      this.cdr.markForCheck();

      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();

      this.selectDisplayedPeriod(period, value);

      return;
    }

    const values = this.getAvailablePeriodValues(period);

    const currentIndex = values.indexOf(value);

    if (currentIndex < 0) {
      return;
    }

    let nextIndex = currentIndex;

    switch (event.key) {
      case 'ArrowDown':
        nextIndex += 1;
        break;

      case 'ArrowUp':
        nextIndex -= 1;
        break;

      case 'Home':
        nextIndex = 0;
        break;

      case 'End':
        nextIndex = values.length - 1;
        break;

      case 'PageUp':
        nextIndex -= period === 'year' ? 10 : 1;

        break;

      case 'PageDown':
        nextIndex += period === 'year' ? 10 : 1;

        break;

      default:
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    nextIndex = Math.min(values.length - 1, Math.max(0, nextIndex));

    this.focusPeriodOption(period, values[nextIndex]);
  }

  protected selectDisplayedPeriod(
    period: CalendarPeriod,

    value: number,
  ): void {
    if (period === 'month') {
      if (
        !Number.isInteger(value) ||
        value < 0 ||
        value > 11 ||
        !this.monthOptions.some(
          (month) => month.value === value && !month.disabled,
        )
      ) {
        return;
      }

      this.setDisplayedMonth(this.viewYear, value);
    } else {
      if (!this.yearOptions.some((year) => year.value === value)) {
        return;
      }

      this.setDisplayedMonth(value, this.viewMonth);
    }

    this.periodMenu = null;

    this.cdr.detectChanges();

    queueMicrotask(() => this.focusPeriodTrigger(period));
  }

  /* =======================================================
     Selection
     ======================================================= */

  protected selectDate(date: Date): void {
    if (this.isDisabled || this.readonly || this.isDateDisabled(date)) {
      return;
    }

    const normalized = normalizeDate(date);

    this.selectedDate = normalized;

    this.viewDate = startOfMonth(normalized);

    const value = formatIsoDate(normalized);

    this.onChange(value);

    this.valueChange.emit(value);

    /*
     * Selecting via keyboard/mouse deliberately
     * finishes DatePicker interaction, so
     * returning focus to the field is appropriate.
     */
    this.closeCalendar(true);
  }

  protected selectYear(year: number): void {
    if (this.isDisabled || this.readonly) {
      return;
    }

    const selected = new Date(year, 0, 1, 12);

    const value = String(year);

    this.selectedDate = selected;

    this.viewDate = startOfMonth(selected);

    this.onChange(value);

    this.valueChange.emit(value);

    this.closeCalendar(true);
  }

  protected selectToday(): void {
    this.selectDate(today());
  }

  protected clearValue(event?: MouseEvent): void {
    event?.stopPropagation();

    if (this.isDisabled || this.readonly || !this.selectedDate) {
      return;
    }

    this.selectedDate = null;

    this.onChange(null);

    this.valueChange.emit(null);

    this.onTouched();

    this.cdr.markForCheck();

    if (!this.opened) {
      queueMicrotask(() => this.dateInput?.nativeElement.focus());
    }
  }

  protected markTouched(): void {
    this.onTouched();
  }

  /* =======================================================
     Day keyboard navigation
     ======================================================= */

  protected handleDayKeydown(
    event: KeyboardEvent,

    date: Date,
  ): void {
    let target: Date | null = null;

    switch (event.key) {
      case 'ArrowLeft':
        target = addDays(
          date,

          this.direction === 'rtl' ? 1 : -1,
        );

        break;

      case 'ArrowRight':
        target = addDays(
          date,

          this.direction === 'rtl' ? -1 : 1,
        );

        break;

      case 'ArrowUp':
        target = addDays(date, -DAYS_IN_WEEK);

        break;

      case 'ArrowDown':
        target = addDays(date, DAYS_IN_WEEK);

        break;

      case 'Home': {
        const offset =
          (date.getDay() - this.weekStartsOn + DAYS_IN_WEEK) % DAYS_IN_WEEK;

        target = addDays(date, -offset);

        break;
      }

      case 'End': {
        const offset =
          (date.getDay() - this.weekStartsOn + DAYS_IN_WEEK) % DAYS_IN_WEEK;

        target = addDays(date, DAYS_IN_WEEK - 1 - offset);

        break;
      }

      case 'PageUp':
        target = addMonths(
          date,

          event.shiftKey ? -12 : -1,
        );

        break;

      case 'PageDown':
        target = addMonths(
          date,

          event.shiftKey ? 12 : 1,
        );

        break;

      default:
        return;
    }

    event.preventDefault();

    if (this.isDateDisabled(target)) {
      return;
    }

    if (
      target.getMonth() !== this.viewMonth ||
      target.getFullYear() !== this.viewYear
    ) {
      this.viewDate = startOfMonth(target);

      this.cdr.detectChanges();
    }

    queueMicrotask(() => this.focusCalendarDate(target));
  }

  /* =======================================================
     Year keyboard navigation
     ======================================================= */

  protected handleYearKeydown(
    event: KeyboardEvent,

    year: number,
  ): void {
    const years = this.yearOptions;

    const index = years.findIndex((option) => option.value === year);

    if (index < 0) {
      return;
    }

    let nextIndex = index;

    switch (event.key) {
      case 'ArrowUp':
        nextIndex -= 3;
        break;

      case 'ArrowDown':
        nextIndex += 3;
        break;

      case 'ArrowLeft':
        nextIndex += this.direction === 'rtl' ? 1 : -1;

        break;

      case 'ArrowRight':
        nextIndex += this.direction === 'rtl' ? -1 : 1;

        break;

      case 'Home':
        nextIndex = 0;
        break;

      case 'End':
        nextIndex = years.length - 1;

        break;

      default:
        return;
    }

    event.preventDefault();

    nextIndex = Math.min(years.length - 1, Math.max(0, nextIndex));

    this.focusCalendarYear(years[nextIndex].value);
  }

  /* =======================================================
     Constraints
     ======================================================= */

  protected isDateDisabled(date: Date): boolean {
    return isOutsideRange(date, this.minDate, this.maxDate);
  }

  private isMonthAvailable(date: Date): boolean {
    const start = startOfMonth(date);

    const end = endOfMonth(date);

    return !(
      (this.minDate && end < this.minDate) ||
      (this.maxDate && start > this.maxDate)
    );
  }

  private setDisplayedMonth(
    year: number,

    month: number,
  ): void {
    const requested = startOfMonth(new Date(year, month, 1, 12));

    const first = this.minDate ? startOfMonth(this.minDate) : null;

    const last = this.maxDate ? startOfMonth(this.maxDate) : null;

    if (first && requested < first) {
      this.viewDate = first;
    } else if (last && requested > last) {
      this.viewDate = last;
    } else {
      this.viewDate = requested;
    }

    this.cdr.markForCheck();
  }

  private resolveInitialViewDate(): Date {
    const candidate = this.selectedDate ?? today();

    if (this.minDate && candidate < this.minDate) {
      return this.minDate;
    }

    if (this.maxDate && candidate > this.maxDate) {
      return this.maxDate;
    }

    return candidate;
  }

  /* =======================================================
     Focus: calendar
     ======================================================= */

  private focusCalendarDate(date: Date): void {
    const panel = this.calendarPanel?.nativeElement;

    if (!panel) {
      return;
    }

    const iso = formatIsoDate(date);

    const preferred = panel.querySelector<HTMLButtonElement>(
      `.moe-date-picker__day[data-date="${iso}"]:not(:disabled)`,
    );

    if (preferred) {
      preferred.focus({ preventScroll: true });

      return;
    }

    this.focusFirstAvailableDate();
  }

  private focusCalendarYear(year: number): void {
    this.calendarPanel?.nativeElement
      .querySelector<HTMLButtonElement>(
        `.moe-date-picker__year[data-year="${year}"]`,
      )
      ?.focus({ preventScroll: true });
  }

  private focusFirstAvailableDate(): void {
    const panel = this.calendarPanel?.nativeElement;

    if (!panel) {
      return;
    }

    const currentMonth = panel.querySelector<HTMLButtonElement>(
      '.moe-date-picker__day:not(.is-outside):not(:disabled)',
    );

    const any = panel.querySelector<HTMLButtonElement>(
      '.moe-date-picker__day:not(:disabled)',
    );

    (currentMonth ?? any)?.focus({ preventScroll: true });
  }

  /* =======================================================
     Focus: internal period menus
     ======================================================= */

  private openPeriodMenu(period: CalendarPeriod): void {
    this.periodMenu = period;

    this.cdr.detectChanges();

    const selected = period === 'month' ? this.viewMonth : this.viewYear;

    queueMicrotask(() => this.focusPeriodOption(period, selected));
  }

  private closePeriodMenu(restoreFocus = true): void {
    const openPeriod = this.periodMenu;

    if (!openPeriod) {
      return;
    }

    this.periodMenu = null;

    this.cdr.detectChanges();

    if (restoreFocus) {
      queueMicrotask(() => this.focusPeriodTrigger(openPeriod));
    }
  }

  private getAvailablePeriodValues(period: CalendarPeriod): readonly number[] {
    if (period === 'month') {
      return this.monthOptions
        .filter((month) => !month.disabled)
        .map((month) => month.value);
    }

    return this.yearOptions.map((year) => year.value);
  }

  private focusPeriodOption(
    period: CalendarPeriod,

    value: number,
  ): void {
    this.calendarPanel?.nativeElement
      .querySelector<HTMLButtonElement>(
        `[data-period-option="${period}"][data-period-value="${value}"]:not(:disabled)`,
      )
      ?.focus({ preventScroll: true });
  }

  private focusPeriodTrigger(period: CalendarPeriod): void {
    this.calendarPanel?.nativeElement
      .querySelector<HTMLButtonElement>(`[data-period-trigger="${period}"]`)
      ?.focus({ preventScroll: true });
  }

  /* =======================================================
     Intl formatter cache
     ======================================================= */

  private resetFormatters(): void {
    this.displayFormatter = undefined;

    this.dayNumberFormatter = undefined;

    this.yearNumberFormatter = undefined;

    this.dayAriaFormatter = undefined;

    this.monthFormatter = undefined;

    this.monthTitleFormatter = undefined;

    this.weekdayFormatter = undefined;
  }

  private getDisplayFormatter(): Intl.DateTimeFormat {
    return (this.displayFormatter ??= new Intl.DateTimeFormat(
      this.locale,
      this.displayOptions,
    ));
  }

  private getDayNumberFormatter(): Intl.NumberFormat {
    return (this.dayNumberFormatter ??= new Intl.NumberFormat(this.locale, {
      useGrouping: false,
    }));
  }

  private getYearNumberFormatter(): Intl.NumberFormat {
    return (this.yearNumberFormatter ??= new Intl.NumberFormat(this.locale, {
      useGrouping: false,
    }));
  }

  private getDayAriaFormatter(): Intl.DateTimeFormat {
    return (this.dayAriaFormatter ??= new Intl.DateTimeFormat(this.locale, {
      weekday: 'long',

      year: 'numeric',

      month: 'long',

      day: 'numeric',
    }));
  }

  private getMonthFormatter(): Intl.DateTimeFormat {
    return (this.monthFormatter ??= new Intl.DateTimeFormat(this.locale, {
      month: 'long',
    }));
  }

  private getMonthTitleFormatter(): Intl.DateTimeFormat {
    return (this.monthTitleFormatter ??= new Intl.DateTimeFormat(this.locale, {
      month: 'long',

      year: 'numeric',
    }));
  }

  private getWeekdayFormatter(): Intl.DateTimeFormat {
    return (this.weekdayFormatter ??= new Intl.DateTimeFormat(this.locale, {
      weekday: 'narrow',
    }));
  }
}

/* =========================================================
   Pure date helpers
   ========================================================= */

function coerceDate(value: Date | string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : normalizeDate(value);
  }

  const input = value.trim();

  const yearMatch = /^(\d{4})$/.exec(input);

  if (yearMatch) {
    return new Date(Number(yearMatch[1]), 0, 1, 12);
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);

  if (isoMatch) {
    const year = Number(isoMatch[1]);

    const month = Number(isoMatch[2]) - 1;

    const day = Number(isoMatch[3]);

    const parsed = new Date(year, month, day, 12);

    if (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month &&
      parsed.getDate() === day
    ) {
      return parsed;
    }

    return null;
  }

  const timestamp = Date.parse(input);

  return Number.isNaN(timestamp) ? null : normalizeDate(new Date(timestamp));
}

/* =========================================================
   Boundary coercion
   ========================================================= */

function coerceBoundaryDate(
  value: MoeDateLike,

  type: 'min' | 'max',
): Date | null {
  if (typeof value === 'string') {
    const yearMatch = /^(\d{4})$/.exec(value.trim());

    if (yearMatch) {
      const year = Number(yearMatch[1]);

      return type === 'min'
        ? new Date(year, 0, 1, 12)
        : new Date(year, 11, 31, 12);
    }
  }

  return coerceDate(value);
}

/* =========================================================
   Range
   ========================================================= */

function isOutsideRange(
  date: Date,

  min: Date | null,

  max: Date | null,
): boolean {
  const normalized = normalizeDate(date);

  return Boolean((min && normalized < min) || (max && normalized > max));
}

/* =========================================================
   Date normalization
   ========================================================= */

function normalizeDate(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

function today(): Date {
  return normalizeDate(new Date());
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12);
}

function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 12);
}

/* =========================================================
   Date arithmetic
   ========================================================= */

function addDays(
  date: Date,

  amount: number,
): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + amount,
    12,
  );
}

function addMonths(
  date: Date,

  amount: number,
): Date {
  const originalDay = date.getDate();

  const target = new Date(date.getFullYear(), date.getMonth() + amount, 1, 12);

  const lastDay = endOfMonth(target).getDate();

  target.setDate(Math.min(originalDay, lastDay));

  return target;
}

/* =========================================================
   Comparison
   ========================================================= */

function isSameDay(
  left: Date,

  right: Date,
): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

/* =========================================================
   ISO formatting
   ========================================================= */

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, '0');

  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}
