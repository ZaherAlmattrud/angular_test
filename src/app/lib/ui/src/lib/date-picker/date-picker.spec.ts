import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CdkConnectedOverlay, OverlayContainer } from '@angular/cdk/overlay';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MoeDatePicker } from './date-picker';

@Component({
  selector: 'moe-test-date-picker-form',
  standalone: true,

  imports: [MoeDatePicker, ReactiveFormsModule],

  template: `
    <moe-date-picker label="Date" locale="en-US" [formControl]="control" />
  `,
})
class DatePickerFormHost {
  readonly control = new FormControl<string | null>('2024-05-10');
}

describe('MoeDatePicker', () => {
  let fixture: ComponentFixture<MoeDatePicker>;

  let component: MoeDatePicker;

  let overlayContainer: OverlayContainer;

  const root = (): HTMLElement => fixture.nativeElement;

  const input = (): HTMLInputElement =>
    root().querySelector('.moe-date-picker__native') as HTMLInputElement;

  const control = (): HTMLElement =>
    root().querySelector('.moe-date-picker__control') as HTMLElement;

  const calendar = (): HTMLElement | null =>
    overlayContainer
      .getContainerElement()
      .querySelector('.moe-date-picker__calendar');

  const openCalendar = async (): Promise<void> => {
    input().click();

    fixture.detectChanges();

    await fixture.whenStable();

    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoeDatePicker],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);

    fixture = TestBed.createComponent(MoeDatePicker);

    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();

    overlayContainer.getContainerElement().replaceChildren();

    vi.restoreAllMocks();
  });

  /* =====================================================
       Rendering
       ===================================================== */

  it('creates with safe defaults', () => {
    expect(component).toBeTruthy();

    expect(root().getAttribute('data-moe-component')).toBe('date-picker');

    expect(input().disabled).toBe(false);

    expect(input().placeholder).toBe('Select date');
  });

  it('creates a generated id', () => {
    expect(input().id).toMatch(/^moe-date-picker-\d+$/);
  });

  it('supports custom id and required state', () => {
    fixture.componentRef.setInput('id', 'start-date');

    fixture.componentRef.setInput('required', true);

    fixture.componentRef.setInput('label', 'Start date');

    fixture.detectChanges();

    const label = root().querySelector('label') as HTMLLabelElement;

    expect(input().id).toBe('start-date');

    expect(input().required).toBe(true);

    expect(label.htmlFor).toBe('start-date');
  });

  /* =====================================================
       Hint / error
       ===================================================== */

  it('shows the hint normally', () => {
    fixture.componentRef.setInput('hint', 'Choose a valid date.');

    fixture.detectChanges();

    const hint = root().querySelector('.moe-date-picker__message');

    expect(hint?.textContent).toContain('Choose a valid date.');

    expect(hint?.classList).not.toContain('moe-date-picker__message--error');
  });

  it('replaces the hint with the error', () => {
    fixture.componentRef.setInput('hint', 'Choose a valid date.');

    fixture.componentRef.setInput('invalid', true);

    fixture.componentRef.setInput('errorMessage', 'Date is required.');

    fixture.detectChanges();

    const messages = root().querySelectorAll('.moe-date-picker__message');

    expect(messages).toHaveLength(1);

    expect(messages[0].textContent).toContain('Date is required.');

    expect(messages[0].classList).toContain('moe-date-picker__message--error');

    expect(input().getAttribute('aria-describedby')).toBe(messages[0].id);
  });

  /* =====================================================
       Controlled value
       ===================================================== */

  it('renders a controlled date value', () => {
    fixture.componentRef.setInput('locale', 'en-US');

    fixture.componentRef.setInput('value', '2024-05-10');

    fixture.detectChanges();

    expect(input().value).toContain('2024');
  });

  it('emits ISO values when selecting a date', () => {
    const values: (string | null)[] = [];

    component.valueChange.subscribe((value) => values.push(value));

    component['selectDate'](new Date(2025, 6, 4, 12));

    expect(values).toEqual(['2025-07-04']);
  });

  /* =====================================================
       Open / close
       ===================================================== */

  it('opens from the field', async () => {
    await openCalendar();

    expect(calendar()).not.toBeNull();

    expect(input().getAttribute('aria-expanded')).toBe('true');

    expect(calendar()?.getAttribute('role')).toBe('dialog');

    expect(calendar()?.hasAttribute('aria-modal')).toBe(false);
  });

  it('opens when the control background or gap is clicked', async () => {
    control().click();

    fixture.detectChanges();

    await fixture.whenStable();

    fixture.detectChanges();

    expect(calendar()).not.toBeNull();
    expect(input().getAttribute('aria-expanded')).toBe('true');
  });

  it('does not open while readonly', async () => {
    fixture.componentRef.setInput('readonly', true);

    fixture.detectChanges();

    await openCalendar();

    expect(calendar()).toBeNull();
  });

  it('does not open while disabled', async () => {
    fixture.componentRef.setInput('disabled', true);

    fixture.detectChanges();

    await openCalendar();

    expect(input().disabled).toBe(true);

    expect(calendar()).toBeNull();
  });

  it('closes on Escape', async () => {
    await openCalendar();

    calendar()?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );

    fixture.detectChanges();

    await Promise.resolve();

    expect(calendar()).toBeNull();
  });

  it('keeps the calendar open and repositions it when the document scrolls', async () => {
    await openCalendar();

    const connectedOverlay = Reflect.get(component, 'connectedOverlay') as
      | CdkConnectedOverlay
      | undefined;

    expect(connectedOverlay).toBeDefined();

    if (!connectedOverlay) {
      throw new Error('Expected the connected date-picker overlay.');
    }

    const updatePosition = vi.spyOn(
      connectedOverlay.overlayRef,
      'updatePosition',
    );

    const animationFrameCallbacks = new Map<number, FrameRequestCallback>();
    let nextFrameId = 0;

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      nextFrameId += 1;
      animationFrameCallbacks.set(nextFrameId, callback);
      return nextFrameId;
    });

    document.dispatchEvent(new Event('scroll'));

    const componentFrame = Reflect.get(component, 'overlayFrame') as
      | number
      | null;

    expect(componentFrame).not.toBeNull();

    if (componentFrame === null) {
      throw new Error('Expected the date-picker to schedule an overlay frame.');
    }

    animationFrameCallbacks.get(componentFrame)?.(0);
    fixture.detectChanges();

    expect(updatePosition).toHaveBeenCalledOnce();
    expect(calendar()).not.toBeNull();
    expect(input().getAttribute('aria-expanded')).toBe('true');
  });

  it('repositions the open calendar when the window resizes', async () => {
    await openCalendar();

    const connectedOverlay = Reflect.get(component, 'connectedOverlay') as
      | CdkConnectedOverlay
      | undefined;

    expect(connectedOverlay).toBeDefined();

    if (!connectedOverlay) {
      throw new Error('Expected the connected date-picker overlay.');
    }

    const updatePosition = vi.spyOn(
      connectedOverlay.overlayRef,
      'updatePosition',
    );

    const animationFrameCallbacks = new Map<number, FrameRequestCallback>();
    let nextFrameId = 0;

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      nextFrameId += 1;
      animationFrameCallbacks.set(nextFrameId, callback);
      return nextFrameId;
    });

    window.dispatchEvent(new Event('resize'));

    const componentFrame = Reflect.get(component, 'overlayFrame') as
      | number
      | null;

    expect(componentFrame).not.toBeNull();

    if (componentFrame === null) {
      throw new Error('Expected the date-picker to schedule an overlay frame.');
    }

    animationFrameCallbacks.get(componentFrame)?.(0);
    fixture.detectChanges();

    expect(updatePosition).toHaveBeenCalledOnce();
    expect(calendar()).not.toBeNull();
  });

  it('closes on an outside click without stealing focus', async () => {
    await openCalendar();
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    outside.click();
    fixture.detectChanges();

    expect(calendar()).toBeNull();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  /* =====================================================
       Clear
       ===================================================== */

  it('clears the selected value', () => {
    const values: (string | null)[] = [];

    component.valueChange.subscribe((value) => values.push(value));

    fixture.componentRef.setInput('value', '2024-05-10');

    fixture.detectChanges();

    const clear = root().querySelector<HTMLButtonElement>(
      '.moe-date-picker__action--clear',
    );

    clear?.click();

    fixture.detectChanges();

    expect(input().value).toBe('');

    expect(values).toEqual([null]);
  });

  /* =====================================================
       Min / max
       ===================================================== */

  it('disables dates outside the allowed range', async () => {
    fixture.componentRef.setInput('locale', 'en-US');

    fixture.componentRef.setInput('value', '2024-05-15');

    fixture.componentRef.setInput('min', '2024-05-10');

    fixture.componentRef.setInput('max', '2024-05-20');

    fixture.detectChanges();

    await openCalendar();

    const day9 = calendar()?.querySelector<HTMLButtonElement>(
      '[data-date="2024-05-09"]',
    );

    const day10 = calendar()?.querySelector<HTMLButtonElement>(
      '[data-date="2024-05-10"]',
    );

    const day21 = calendar()?.querySelector<HTMLButtonElement>(
      '[data-date="2024-05-21"]',
    );

    expect(day9?.disabled).toBe(true);

    expect(day10?.disabled).toBe(false);

    expect(day21?.disabled).toBe(true);
  });

  /* =====================================================
       Year mode
       ===================================================== */

  it('selects and emits only the year in year mode', async () => {
    const values: (string | null)[] = [];

    component.valueChange.subscribe((value) => values.push(value));

    fixture.componentRef.setInput('selectionMode', 'year');

    fixture.componentRef.setInput('locale', 'en-US');

    fixture.componentRef.setInput('min', '2020');

    fixture.componentRef.setInput('max', '2025');

    fixture.componentRef.setInput('value', '2021');

    fixture.detectChanges();

    expect(input().value).toBe('2021');

    await openCalendar();

    const year =
      calendar()?.querySelector<HTMLButtonElement>('[data-year="2024"]');

    expect(year).not.toBeNull();

    year?.click();

    fixture.detectChanges();

    expect(values).toEqual(['2024']);

    expect(input().value).toBe('2024');
  });

  /* =====================================================
       Direction
       ===================================================== */

  it('supports RTL direction', async () => {
    fixture.componentRef.setInput('direction', 'rtl');

    fixture.componentRef.setInput('locale', 'ar-IQ');

    fixture.componentRef.setInput('value', '2024-05-15');

    fixture.detectChanges();

    await openCalendar();

    expect(calendar()?.getAttribute('dir')).toBe('rtl');
  });

  it('reverses horizontal day keyboard navigation in RTL', async () => {
    fixture.componentRef.setInput('direction', 'rtl');

    fixture.componentRef.setInput('locale', 'en-US');

    fixture.componentRef.setInput('value', '2024-05-15');

    fixture.detectChanges();

    await openCalendar();

    const selected = calendar()?.querySelector<HTMLButtonElement>(
      '[data-date="2024-05-15"]',
    );

    selected?.focus();

    selected?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true,
        cancelable: true,
      }),
    );

    fixture.detectChanges();

    await Promise.resolve();

    const active = document.activeElement as HTMLElement;

    expect(active.getAttribute('data-date')).toBe('2024-05-16');
  });
});

/* =========================================================
   CVA
   ========================================================= */

describe('MoeDatePicker ControlValueAccessor', () => {
  let fixture: ComponentFixture<DatePickerFormHost>;

  let host: DatePickerFormHost;

  let overlayContainer: OverlayContainer;

  const input = (): HTMLInputElement =>
    fixture.nativeElement.querySelector('.moe-date-picker__native');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatePickerFormHost],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);

    fixture = TestBed.createComponent(DatePickerFormHost);

    host = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();

    overlayContainer.getContainerElement().replaceChildren();
  });

  it('renders FormControl values', () => {
    expect(input().value).toContain('2024');

    host.control.setValue('2025-09-21');

    fixture.detectChanges();

    expect(input().value).toContain('2025');
  });

  it('updates the FormControl after selection', async () => {
    input().click();

    fixture.detectChanges();

    await fixture.whenStable();

    fixture.detectChanges();

    const day = overlayContainer
      .getContainerElement()
      .querySelector<HTMLButtonElement>('.moe-date-picker__day:not(:disabled)');

    day?.click();

    fixture.detectChanges();

    expect(host.control.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('marks the FormControl touched on blur', () => {
    input().dispatchEvent(new Event('blur'));

    fixture.detectChanges();

    expect(host.control.touched).toBe(true);
  });

  it('follows FormControl disabled state', () => {
    host.control.disable();

    fixture.detectChanges();

    expect(input().disabled).toBe(true);

    host.control.enable();

    fixture.detectChanges();

    expect(input().disabled).toBe(false);
  });
});
