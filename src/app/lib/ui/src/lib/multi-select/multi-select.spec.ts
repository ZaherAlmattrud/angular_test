import { CdkConnectedOverlay, OverlayContainer } from '@angular/cdk/overlay';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MoeMultiSelect,
  type MoeMultiSelectSelectionChange,
} from './multi-select';

import type {
  MoeSelectOption,
  MoeSelectOptionGroup,
  MoeSelectValue,
} from '../SelectTypes';

const OPTIONS: readonly MoeSelectOption[] = [
  {
    label: 'Alpha',
    value: 'alpha',
  },
  {
    label: 'Unavailable',
    value: 'disabled',
    disabled: true,
  },
  {
    label: 'Hidden',
    value: 'hidden',
    hidden: true,
  },
  {
    label: 'Café',
    value: 'cafe',
  },
  {
    label: 'Numeric',
    value: 1,
  },
  {
    label: 'String numeric',
    value: '1',
  },
];

const GROUPS: readonly MoeSelectOptionGroup[] = [
  {
    label: 'Active team',
    options: [
      {
        label: 'Delta',
        value: 'delta',
      },
      {
        label: 'Echo',
        value: 'echo',
        disabled: true,
      },
    ],
  },
  {
    label: 'Locked team',
    disabled: true,
    options: [
      {
        label: 'Foxtrot',
        value: 'foxtrot',
      },
    ],
  },
];

@Component({
  standalone: true,

  imports: [MoeMultiSelect, ReactiveFormsModule],

  template: `
    <moe-multi-select
      [formControl]="control"
      [options]="options"
      label="Projects"
      placeholder="Choose projects"
    />
  `,
})
class FormHost {
  readonly control = new FormControl<readonly MoeSelectValue[]>(['alpha'], {
    nonNullable: true,
  });

  readonly options = OPTIONS;
}

describe('MoeMultiSelect', () => {
  let fixture: ComponentFixture<MoeMultiSelect>;

  let component: MoeMultiSelect;

  let overlayContainer: OverlayContainer;

  let overlayElement: HTMLElement;

  const trigger = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('.moe-multi-select__trigger');

  const openMultiSelect = (): void => {
    trigger().click();

    fixture.detectChanges();
  };

  const searchInput = (): HTMLInputElement => {
    const input = overlayElement.querySelector<HTMLInputElement>(
      '.moe-multi-select__search-input',
    );

    if (!input) {
      throw new Error('Expected multi-select search input.');
    }

    return input;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoeMultiSelect],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);

    fixture = TestBed.createComponent(MoeMultiSelect);

    overlayElement = document.body;

    component = fixture.componentInstance;

    fixture.componentRef.setInput('options', OPTIONS);

    fixture.componentRef.setInput('placeholder', 'Choose options');

    fixture.detectChanges();
  });

  afterEach(() => {
    overlayContainer.ngOnDestroy();
    vi.unstubAllGlobals();
  });

  it('creates with safe defaults', () => {
    expect(component).toBeTruthy();

    expect(fixture.nativeElement.getAttribute('data-moe-component')).toBe(
      'multi-select',
    );

    expect(trigger().id).toMatch(/^moe-multi-select-\d+$/);

    expect(trigger().type).toBe('button');

    expect(trigger().getAttribute('role')).toBe('combobox');

    expect(trigger().getAttribute('aria-expanded')).toBe('false');

    expect(trigger().textContent).toContain('Choose options');
  });

  it('supports custom id, size and required state', () => {
    fixture.componentRef.setInput('id', 'projects');

    fixture.componentRef.setInput('size', 'md');

    fixture.componentRef.setInput('label', 'Projects');

    fixture.componentRef.setInput('required', true);

    fixture.detectChanges();

    const label: HTMLLabelElement = fixture.nativeElement.querySelector(
      '.moe-multi-select__label',
    );

    expect(trigger().id).toBe('projects');

    expect(label.htmlFor).toBe('projects');

    expect(label.textContent).toContain('*');

    expect(trigger().classList).toContain('moe-multi-select__control--md');

    expect(trigger().getAttribute('aria-required')).toBe('true');
  });

  it('replaces the hint with the error', () => {
    fixture.componentRef.setInput('hint', 'Choose one or more projects.');

    fixture.detectChanges();

    const hintId = `${trigger().id}-hint`;

    const errorId = `${trigger().id}-error`;

    expect(trigger().getAttribute('aria-describedby')).toBe(hintId);

    expect(fixture.nativeElement.querySelector(`#${hintId}`)).not.toBeNull();

    fixture.componentRef.setInput('invalid', true);

    fixture.componentRef.setInput('errorMessage', 'A project is required.');

    fixture.detectChanges();

    expect(trigger().getAttribute('aria-describedby')).toBe(errorId);

    expect(fixture.nativeElement.querySelector(`#${hintId}`)).toBeNull();

    const error: HTMLElement | null = fixture.nativeElement.querySelector(
      `#${errorId}`,
    );

    expect(error).not.toBeNull();

    expect(error?.textContent).toContain('A project is required.');

    expect(error?.classList).toContain('moe-multi-select__message--error');
  });

  it('keeps the hint when invalid without an error message', () => {
    fixture.componentRef.setInput('hint', 'Choose one or more projects.');

    fixture.componentRef.setInput('invalid', true);

    fixture.detectChanges();

    const hintId = `${trigger().id}-hint`;

    expect(trigger().getAttribute('aria-describedby')).toBe(hintId);

    expect(fixture.nativeElement.querySelector(`#${hintId}`)).not.toBeNull();
  });

  it('opens and renders visible options', () => {
    openMultiSelect();

    const listbox = overlayElement.querySelector('[role="listbox"]');

    const options = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );

    expect(listbox).toBeTruthy();

    expect(listbox?.getAttribute('aria-multiselectable')).toBe('true');

    expect(trigger().getAttribute('aria-expanded')).toBe('true');

    expect(options.map((option) => option.textContent?.trim())).toEqual([
      'Alpha',
      'Unavailable',
      'Café',
      'Numeric',
      'String numeric',
    ]);

    expect(options[1].disabled).toBe(true);
  });

  it('matches the trigger width each time the panel opens', () => {
    let width = 240;

    vi.spyOn(trigger(), 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          x: 0,
          y: 0,
          top: 0,
          right: width,
          bottom: 32,
          left: 0,
          width,
          height: 32,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    openMultiSelect();

    const panel = overlayElement.querySelector('.moe-multi-select__panel');
    const pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(pane?.style.width).toBe('240px');

    trigger().click();
    fixture.detectChanges();

    width = 320;
    trigger().click();
    fixture.detectChanges();

    const reopenedPanel = overlayElement.querySelector(
      '.moe-multi-select__panel',
    );
    const reopenedPane =
      reopenedPanel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(pane?.isConnected).toBe(false);
    expect(reopenedPane).not.toBe(pane);
    expect(reopenedPane?.style.width).toBe('320px');
  });

  it('keeps the overlay open and repositions on document scroll without remeasuring width', async () => {
    const animationFrameCallbacks: FrameRequestCallback[] = [];

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      animationFrameCallbacks.push(callback);

      return animationFrameCallbacks.length;
    });

    vi.spyOn(trigger(), 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      right: 240,
      bottom: 32,
      left: 0,
      width: 240,
      height: 32,
      toJSON: () => ({}),
    } as DOMRect);

    openMultiSelect();

    await Promise.resolve();

    const panel = overlayElement.querySelector('.moe-multi-select__panel');
    const pane = panel?.closest('.cdk-overlay-pane');
    const connectedOverlay = (
      component as unknown as {
        connectedOverlay: () => CdkConnectedOverlay | undefined;
      }
    ).connectedOverlay();

    expect(panel).not.toBeNull();
    expect(pane).not.toBeNull();
    expect(connectedOverlay).toBeDefined();

    if (!connectedOverlay) {
      throw new Error('Expected the connected overlay to be available.');
    }

    // Ignore animation frames scheduled internally while CDK attaches the overlay.
    animationFrameCallbacks.length = 0;

    const updatePosition = vi.spyOn(
      connectedOverlay.overlayRef,
      'updatePosition',
    );
    const updateSize = vi.spyOn(connectedOverlay.overlayRef, 'updateSize');

    document.dispatchEvent(new Event('scroll'));

    const componentFrame = Reflect.get(component, 'overlayFrame') as
      | number
      | null;

    expect(componentFrame).not.toBeNull();

    if (componentFrame === null) {
      throw new Error(
        'Expected the multi-select to schedule an overlay frame.',
      );
    }

    animationFrameCallbacks[componentFrame - 1]?.(0);
    fixture.detectChanges();

    expect(updatePosition).toHaveBeenCalledTimes(1);
    expect(updateSize).not.toHaveBeenCalled();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(panel?.isConnected).toBe(true);
    expect(pane?.isConnected).toBe(true);
    expect(overlayElement.querySelector('.moe-multi-select__panel')).toBe(
      panel,
    );
  });

  it('still refreshes width when resize follows scroll in the same frame', async () => {
    let width = 240;

    vi.spyOn(trigger(), 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          x: 0,
          y: 0,
          top: 0,
          right: width,
          bottom: 32,
          left: 0,
          width,
          height: 32,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    const animationFrameCallbacks: FrameRequestCallback[] = [];

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      animationFrameCallbacks.push(callback);

      return animationFrameCallbacks.length;
    });

    openMultiSelect();

    await Promise.resolve();

    const panel = overlayElement.querySelector('.moe-multi-select__panel');
    const pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(pane?.style.width).toBe('240px');

    // CDK may schedule its own RAF work while attaching the overlay.
    animationFrameCallbacks.length = 0;

    width = 320;

    document.dispatchEvent(new Event('scroll'));

    const frameAfterScroll = Reflect.get(component, 'overlayFrame') as
      | number
      | null;

    expect(frameAfterScroll).not.toBeNull();

    window.dispatchEvent(new Event('resize'));

    const frameAfterResize = Reflect.get(component, 'overlayFrame') as
      | number
      | null;

    // Resize upgrades the already-scheduled component frame to also sync width;
    // it must not replace that component frame even if CDK schedules its own RAF.
    expect(frameAfterResize).toBe(frameAfterScroll);

    if (frameAfterResize === null) {
      throw new Error(
        'Expected the multi-select to keep its scheduled overlay frame.',
      );
    }

    animationFrameCallbacks[frameAfterResize - 1]?.(0);
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(pane?.style.width).toBe('320px');
  });

  it('keeps the overlay open and refreshes its width on resize', async () => {
    let width = 240;

    vi.spyOn(trigger(), 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          x: 0,
          y: 0,
          top: 0,
          right: width,
          bottom: 32,
          left: 0,
          width,
          height: 32,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    const animationFrameCallbacks: FrameRequestCallback[] = [];

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      animationFrameCallbacks.push(callback);

      return animationFrameCallbacks.length;
    });

    openMultiSelect();

    await Promise.resolve();

    let panel = overlayElement.querySelector('.moe-multi-select__panel');
    let pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(pane?.style.width).toBe('240px');

    width = 320;

    window.dispatchEvent(new Event('resize'));

    animationFrameCallbacks[animationFrameCallbacks.length - 1]?.(0);
    fixture.detectChanges();

    panel = overlayElement.querySelector('.moe-multi-select__panel');
    pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(panel).not.toBeNull();
    expect(pane?.style.width).toBe('320px');
  });
  it('refreshes width when the trigger itself resizes after responsive layout settles', async () => {
    let width = 240;

    vi.spyOn(trigger(), 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          x: 0,
          y: 0,
          top: 0,
          right: width,
          bottom: 32,
          left: 0,
          width,
          height: 32,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    const animationFrameCallbacks: FrameRequestCallback[] = [];

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      animationFrameCallbacks.push(callback);

      return animationFrameCallbacks.length;
    });

    const resizeObserverCallbacks: ResizeObserverCallback[] = [];
    const observe = vi.fn();
    const disconnect = vi.fn();

    class ResizeObserverMock {
      constructor(callback: ResizeObserverCallback) {
        resizeObserverCallbacks.push(callback);
      }

      observe = observe;
      unobserve = vi.fn();
      disconnect = disconnect;
    }

    vi.stubGlobal('ResizeObserver', ResizeObserverMock);

    openMultiSelect();

    await Promise.resolve();

    const panel = overlayElement.querySelector('.moe-multi-select__panel');
    const pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(observe).toHaveBeenCalledWith(trigger());
    expect(pane?.style.width).toBe('240px');

    // Ignore RAF work caused by the initial overlay attachment.
    animationFrameCallbacks.length = 0;

    width = 520;

    resizeObserverCallbacks[0]?.([], {} as ResizeObserver);

    const componentFrame = Reflect.get(component, 'overlayFrame') as
      | number
      | null;

    expect(componentFrame).not.toBeNull();

    if (componentFrame === null) {
      throw new Error(
        'Expected the multi-select to schedule an overlay frame.',
      );
    }

    animationFrameCallbacks[componentFrame - 1]?.(0);
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(pane?.style.width).toBe('520px');

    trigger().click();
    fixture.detectChanges();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('closes on an outside click without stealing focus', () => {
    openMultiSelect();
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    outside.click();
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('keeps the overlay direction', () => {
    fixture.nativeElement.style.direction = 'rtl';

    openMultiSelect();

    expect(
      overlayElement
        .querySelector('.moe-multi-select__panel')
        ?.getAttribute('dir'),
    ).toBe('rtl');
  });

  it('selects multiple options without closing', () => {
    const valueChange = vi.fn();

    const selectionChange = vi.fn();

    component.valueChange.subscribe(valueChange);

    component.selectionChange.subscribe(selectionChange);

    openMultiSelect();

    const alpha = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    ).find((option) => option.textContent?.includes('Alpha'));

    alpha?.click();

    fixture.detectChanges();

    expect(component.value).toEqual(['alpha']);

    expect(valueChange).toHaveBeenCalledWith(['alpha']);

    expect(selectionChange).toHaveBeenCalledWith({
      values: ['alpha'],
      option: OPTIONS[0],
      selected: true,
    } satisfies MoeMultiSelectSelectionChange);

    expect(trigger().getAttribute('aria-expanded')).toBe('true');

    expect(
      overlayElement.querySelector('.moe-multi-select__panel'),
    ).not.toBeNull();
  });

  it('toggles a selected option off', () => {
    component.writeValue(['alpha', 'cafe']);

    fixture.detectChanges();

    openMultiSelect();

    const alpha = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    ).find((option) => option.textContent?.includes('Alpha'));

    alpha?.click();

    fixture.detectChanges();

    expect(component.value).toEqual(['cafe']);
  });

  it('keeps numeric and string values distinct', () => {
    component.writeValue([1, '1']);

    fixture.detectChanges();

    expect(component.value).toEqual([1, '1']);

    const badges = Array.from(
      fixture.nativeElement.querySelectorAll('.moe-multi-select__badge'),
    );

    expect(badges).toHaveLength(2);
  });

  it('removes a selected badge', () => {
    component.writeValue(['alpha', 'cafe']);

    fixture.detectChanges();

    const remove: HTMLButtonElement = fixture.nativeElement.querySelector(
      'button[aria-label="Remove Alpha"]',
    );

    expect(remove).toBeTruthy();

    remove.click();

    fixture.detectChanges();

    expect(component.value).toEqual(['cafe']);
  });

  it('prevents additional selections after reaching maxSelections', () => {
    fixture.componentRef.setInput('maxSelections', 1);
    openMultiSelect();

    const options = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );
    const alpha = options.find((option) =>
      option.textContent?.includes('Alpha'),
    );

    alpha?.click();
    fixture.detectChanges();

    const cafe = overlayElement.querySelector<HTMLButtonElement>(
      '[id$="string-cafe"]',
    );

    expect(component.value).toEqual(['alpha']);
    expect(alpha?.disabled).toBe(false);
    expect(cafe?.disabled).toBe(true);

    cafe?.click();
    fixture.detectChanges();

    expect(component.value).toEqual(['alpha']);
  });

  it('shows the latest selection and a tooltip summary after the threshold', () => {
    const options = Array.from({ length: 11 }, (_, index) => ({
      label: `Option ${index + 1}`,
      value: `option-${index + 1}`,
    }));

    fixture.componentRef.setInput('options', options);
    component.writeValue(options.map((option) => option.value));
    fixture.detectChanges();

    const nativeElement = fixture.nativeElement as HTMLElement;
    const badges = Array.from(
      nativeElement.querySelectorAll<HTMLElement>('.moe-multi-select__badge'),
    );
    const overflow: HTMLElement = fixture.nativeElement.querySelector(
      '.moe-multi-select__badge--overflow',
    );
    expect(badges).toHaveLength(2);
    expect(badges[0].textContent).toContain('Option 11');
    expect(overflow.textContent).toContain('+10 more');
    expect(overflow.tabIndex).toBe(0);
    expect(overflow.querySelector('ng-icon')).not.toBeNull();

    overflow.click();
    fixture.detectChanges();

    const tooltip = fixture.nativeElement.ownerDocument.body.querySelector(
      '[role="tooltip"]',
    ) as HTMLElement;

    expect(tooltip).not.toBeNull();
    expect(overflow.getAttribute('aria-describedby')).toBe(tooltip.id);
    expect(tooltip.getAttribute('role')).toBe('tooltip');
    expect(tooltip.textContent).toContain('Option 1');
    expect(tooltip.textContent).toContain('Option 10');
    expect(tooltip.textContent).not.toContain('Option 11');
  });

  it('does not open while disabled', () => {
    fixture.componentRef.setInput('disabled', true);

    fixture.detectChanges();

    trigger().click();

    fixture.detectChanges();

    expect(trigger().disabled).toBe(true);

    expect(overlayElement.querySelector('.moe-multi-select__panel')).toBeNull();
  });

  it('does not open while loading', () => {
    fixture.componentRef.setInput('loading', true);

    fixture.detectChanges();

    trigger().click();

    fixture.detectChanges();

    expect(trigger().disabled).toBe(true);

    expect(trigger().getAttribute('aria-busy')).toBe('true');

    expect(overlayElement.querySelector('.moe-multi-select__panel')).toBeNull();
  });

  it('renders groups and prevents disabled groups from being selected', () => {
    fixture.componentRef.setInput('options', []);

    fixture.componentRef.setInput('groups', GROUPS);

    openMultiSelect();

    const labels = Array.from(
      overlayElement.querySelectorAll('.moe-multi-select__group-label'),
    ).map((label) => label.textContent?.trim());

    const options = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );

    expect(labels).toEqual(['Active team', 'Locked team']);

    expect(
      options.find((option) => option.textContent?.includes('Echo'))?.disabled,
    ).toBe(true);

    expect(
      options.find((option) => option.textContent?.includes('Foxtrot'))
        ?.disabled,
    ).toBe(true);
  });

  it('filters and highlights search without accents', () => {
    fixture.componentRef.setInput('searchable', true);

    openMultiSelect();

    const search = searchInput();

    search.value = 'cafe';

    search.dispatchEvent(
      new Event('input', {
        bubbles: true,
      }),
    );

    fixture.detectChanges();

    const options = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );

    expect(options).toHaveLength(1);

    expect(options[0].textContent).toContain('Café');

    expect(options[0].querySelector('mark')?.textContent?.trim()).toBe('Café');
  });

  it('shows no-results text', () => {
    fixture.componentRef.setInput('searchable', true);

    fixture.componentRef.setInput('noResultsLabel', 'Nothing found');

    openMultiSelect();

    const search = searchInput();

    search.value = 'missing';

    search.dispatchEvent(
      new Event('input', {
        bubbles: true,
      }),
    );

    fixture.detectChanges();

    expect(
      overlayElement.querySelector('.moe-multi-select__empty')?.textContent,
    ).toContain('Nothing found');
  });

  it('supports keyboard selection while keeping the panel open', () => {
    trigger().dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
      }),
    );

    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');

    expect(trigger().getAttribute('aria-activedescendant')).toContain('alpha');

    trigger().dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
      }),
    );

    fixture.detectChanges();

    expect(component.value).toEqual(['alpha']);

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
  });

  it('closes on Escape without changing values', () => {
    component.writeValue(['alpha']);

    openMultiSelect();

    trigger().dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
      }),
    );

    fixture.detectChanges();

    expect(component.value).toEqual(['alpha']);

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('MoeMultiSelect ControlValueAccessor', () => {
  let fixture: ComponentFixture<FormHost>;

  let host: FormHost;

  let overlayContainer: OverlayContainer;

  let overlayElement: HTMLElement;

  const trigger = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('.moe-multi-select__trigger');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormHost],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);

    fixture = TestBed.createComponent(FormHost);

    overlayElement = document.body;

    host = fixture.componentInstance;

    fixture.detectChanges();

    await fixture.whenStable();
  });

  afterEach(() => {
    overlayContainer.ngOnDestroy();
  });

  it('renders FormControl values', async () => {
    expect(trigger().textContent).toContain('Alpha');

    host.control.setValue(['alpha', 'cafe']);

    fixture.detectChanges();

    await fixture.whenStable();

    expect(trigger().textContent).toContain('2 selected');

    const badges = Array.from(
      fixture.nativeElement.querySelectorAll('.moe-multi-select__badge'),
    );

    expect(badges).toHaveLength(2);
  });

  it('updates the FormControl when options are toggled', () => {
    trigger().click();

    fixture.detectChanges();

    const cafe = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    ).find((option) => option.textContent?.includes('Café'));

    cafe?.click();

    fixture.detectChanges();

    expect(host.control.value).toEqual(['alpha', 'cafe']);
  });

  it('marks the FormControl touched on blur', () => {
    expect(host.control.touched).toBe(false);

    trigger().dispatchEvent(new Event('blur'));

    expect(host.control.touched).toBe(true);
  });

  it('follows FormControl disabled state', async () => {
    host.control.disable();

    fixture.detectChanges();

    await fixture.whenStable();

    expect(trigger().disabled).toBe(true);

    host.control.enable();

    fixture.detectChanges();

    await fixture.whenStable();

    expect(trigger().disabled).toBe(false);
  });
});
