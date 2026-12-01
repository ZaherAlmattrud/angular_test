import { CdkConnectedOverlay, OverlayContainer } from '@angular/cdk/overlay';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MoeDropdown,
  MoeDropdownGroup,
  MoeDropdownItem,
  MoeDropdownSelectionChange,
} from './dropdown';

const OPTIONS = [
  { id: 'alpha', label: 'Alpha', value: 'alpha' },
  { id: 'disabled', label: 'Unavailable', value: 'disabled', disabled: true },
  { id: 'hidden', label: 'Hidden', value: 'hidden', hidden: true },
  { id: 'cafe', label: 'Café', value: 'cafe' },
] as const satisfies readonly MoeDropdownItem[];

const GROUPS: readonly MoeDropdownGroup[] = [
  {
    label: 'Active team',
    items: [
      { id: 'delta', label: 'Delta', value: 'delta' },
      { id: 'echo', label: 'Echo', value: 'echo', disabled: true },
    ],
  },
  {
    label: 'Locked team',
    disabled: true,
    items: [{ id: 'foxtrot', label: 'Foxtrot', value: 'foxtrot' }],
  },
];

const TREE_GROUPS: readonly MoeDropdownGroup[] = [
  {
    label: 'Active team',
    items: [
      {
        id: 'umbrella',
        label: 'Umbrella',
        children: [{ id: 'delta', label: 'Delta', value: 'delta' }],
      },
    ],
  },
];

@Component({
  imports: [MoeDropdown, ReactiveFormsModule],
  template: `
    <moe-dropdown
      [formControl]="control"
      [items]="options"
      label="Project"
      placeholder="Choose a project"
    />
  `,
})
class FormHost {
  readonly control = new FormControl<string | number | null>('alpha');
  readonly options = OPTIONS;
}

describe('MoeDropdown', () => {
  let fixture: ComponentFixture<MoeDropdown>;
  let component: MoeDropdown;
  let overlayContainer: OverlayContainer;
  let overlayElement: HTMLElement;

  const trigger = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('.moe-dropdown__trigger');

  const control = (): HTMLElement =>
    fixture.nativeElement.querySelector('.moe-dropdown__control');

  const openDropdown = (): void => {
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
  };

  const searchInput = (): HTMLInputElement => {
    const input = overlayElement.querySelector<HTMLInputElement>(
      '.moe-dropdown__search-input',
    );

    if (!input) {
      throw new Error('Expected the searchable dropdown input to be rendered.');
    }

    return input;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoeDropdown],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);
    overlayElement = overlayContainer.getContainerElement();
    fixture = TestBed.createComponent(MoeDropdown);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('items', OPTIONS);
    fixture.componentRef.setInput('placeholder', 'Choose an option');
    fixture.detectChanges();
  });

  afterEach(() => {
    overlayContainer.ngOnDestroy();
    vi.unstubAllGlobals();
  });

  it('renders safe defaults and a generated accessible id', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.getAttribute('data-moe-component')).toBe(
      'dropdown',
    );
    expect(trigger().id).toMatch(/^moe-dropdown-\d+$/);
    expect(trigger().type).toBe('button');
    expect(trigger().getAttribute('role')).toBe('combobox');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().textContent).toContain('Choose an option');
    expect(control().classList).toContain('moe-dropdown__control--sm');
  });

  it('reflects custom id, size, label, required, and invalid inputs', () => {
    fixture.componentRef.setInput('id', 'project-dropdown');
    fixture.componentRef.setInput('size', 'lg');
    fixture.componentRef.setInput('label', 'Project');
    fixture.componentRef.setInput('required', true);
    fixture.componentRef.setInput('invalid', true);
    fixture.detectChanges();

    const label: HTMLLabelElement = fixture.nativeElement.querySelector(
      '.moe-dropdown__label',
    );

    expect(trigger().id).toBe('project-dropdown');
    expect(label.htmlFor).toBe('project-dropdown');
    expect(label.textContent).toContain('*');
    expect(trigger().getAttribute('aria-required')).toBe('true');
    expect(trigger().getAttribute('aria-invalid')).toBe('true');
    expect(control().classList).toContain('moe-dropdown__control--lg');
  });

  it('connects the visible hint or error through aria-describedby', () => {
    fixture.componentRef.setInput('hint', 'Choose the owning project.');

    fixture.detectChanges();

    const hintId = `${trigger().id}-hint`;
    const errorId = `${trigger().id}-error`;

    let hint: HTMLElement | null = fixture.nativeElement.querySelector(
      `#${hintId}`,
    );

    expect(trigger().getAttribute('aria-describedby')).toBe(hintId);

    expect(hint).not.toBeNull();

    expect(hint?.textContent).toContain('Choose the owning project.');

    /*
     * Now make it invalid with an explicit error.
     * Error replaces the hint.
     */
    fixture.componentRef.setInput('invalid', true);

    fixture.componentRef.setInput('errorMessage', 'A project is required.');

    fixture.detectChanges();

    hint = fixture.nativeElement.querySelector(`#${hintId}`);

    const error: HTMLElement | null = fixture.nativeElement.querySelector(
      `#${errorId}`,
    );

    expect(trigger().getAttribute('aria-describedby')).toBe(errorId);

    expect(hint).toBeNull();

    expect(error).not.toBeNull();

    expect(error?.textContent).toContain('A project is required.');

    expect(error?.classList).toContain('moe-dropdown__message--error');
  });
  it('shows the hint when invalid but no error message exists', () => {
    fixture.componentRef.setInput('hint', 'Choose the owning project.');

    fixture.componentRef.setInput('invalid', true);

    fixture.detectChanges();

    const hintId = `${trigger().id}-hint`;

    const hint: HTMLElement | null = fixture.nativeElement.querySelector(
      `#${hintId}`,
    );

    expect(hint).not.toBeNull();

    expect(trigger().getAttribute('aria-describedby')).toBe(hintId);

    expect(hint?.textContent).toContain('Choose the owning project.');
  });
  it('opens the listbox and renders only visible options', () => {
    openDropdown();

    const listbox = overlayElement.querySelector('[role="listbox"]');
    const optionButtons = Array.from(
      overlayElement.querySelectorAll<HTMLElement>('[role="option"]'),
    );

    expect(listbox).toBeTruthy();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(optionButtons.map((option) => option.textContent?.trim())).toEqual([
      'Alpha',
      'Unavailable',
      'Café',
    ]);
    expect(optionButtons[1].getAttribute('aria-disabled')).toBe('true');
  });

  it('matches the trigger width each time the panel opens', async () => {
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

    openDropdown();
    await Promise.resolve();

    let panel = overlayElement.querySelector('.moe-dropdown__panel');
    let pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(pane?.style.width).toBe('240px');

    trigger().click();
    fixture.detectChanges();

    width = 320;

    trigger().click();
    fixture.detectChanges();
    await Promise.resolve();

    panel = overlayElement.querySelector('.moe-dropdown__panel');
    pane = panel?.closest<HTMLElement>('.cdk-overlay-pane');

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(pane?.style.width).toBe('320px');
  });

  it('keeps the overlay open and repositions it when the document scrolls', async () => {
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

    openDropdown();
    await Promise.resolve();

    const panel = overlayElement.querySelector('.moe-dropdown__panel');
    const pane = panel?.closest('.cdk-overlay-pane');
    const connectedOverlay = Reflect.get(component, 'connectedOverlay') as
      | CdkConnectedOverlay
      | undefined;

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
      throw new Error('Expected the dropdown to schedule an overlay frame.');
    }

    animationFrameCallbacks[componentFrame - 1]?.(0);
    fixture.detectChanges();

    expect(updatePosition).toHaveBeenCalledTimes(1);
    expect(updateSize).not.toHaveBeenCalled();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(panel?.isConnected).toBe(true);
    expect(pane?.isConnected).toBe(true);
  });

  it('refreshes width when resize follows scroll in the same frame', async () => {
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

    openDropdown();
    await Promise.resolve();

    const panel = overlayElement.querySelector('.moe-dropdown__panel');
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
        'Expected the dropdown to keep its scheduled overlay frame.',
      );
    }

    animationFrameCallbacks[frameAfterResize - 1]?.(0);
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(pane?.style.width).toBe('320px');
  });

  it('refreshes width when the trigger itself resizes after layout settles', async () => {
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

    openDropdown();
    await Promise.resolve();

    const panel = overlayElement.querySelector('.moe-dropdown__panel');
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
      throw new Error('Expected the dropdown to schedule an overlay frame.');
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
    openDropdown();
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    outside.click();
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('closes on Escape from overlay content and restores trigger focus', () => {
    fixture.componentRef.setInput('searchable', true);
    openDropdown();

    searchInput().dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger());
  });

  it('keeps the overlay open when search becomes available', () => {
    openDropdown();

    fixture.componentRef.setInput('searchable', true);
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(
      overlayElement.querySelector('.moe-dropdown__search-input'),
    ).not.toBeNull();
  });

  it('keeps the overlay panel in the trigger direction', () => {
    fixture.nativeElement.style.direction = 'rtl';
    openDropdown();

    expect(
      overlayElement.querySelector('.moe-dropdown__panel')?.getAttribute('dir'),
    ).toBe('rtl');
  });

  it('selects an option, emits both events, and closes the panel', () => {
    const valueChange = vi.fn();
    const selectionChange = vi.fn();
    component.valueChange.subscribe(valueChange);
    component.selectionChange.subscribe(selectionChange);

    openDropdown();
    const cafeOption = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    ).find((option) => option.textContent?.includes('Café'));

    cafeOption?.click();
    fixture.detectChanges();

    expect(valueChange).toHaveBeenCalledWith('cafe');
    expect(selectionChange).toHaveBeenCalledWith({
      value: 'cafe',
      item: OPTIONS[3],
    } satisfies MoeDropdownSelectionChange);
    expect(trigger().textContent).toContain('Café');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(overlayElement.querySelector('.moe-dropdown__panel')).toBeNull();
  });

  it('does not open while disabled or loading', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();

    expect(trigger().disabled).toBe(true);
    expect(overlayElement.querySelector('.moe-dropdown__panel')).toBeNull();

    fixture.componentRef.setInput('disabled', false);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();

    expect(trigger().disabled).toBe(true);
    expect(trigger().getAttribute('aria-busy')).toBe('true');
    expect(overlayElement.querySelector('.moe-dropdown__panel')).toBeNull();
  });

  it('renders groups and prevents disabled groups from being selected', () => {
    fixture.componentRef.setInput('items', []);
    fixture.componentRef.setInput('groups', GROUPS);
    openDropdown();

    const labels = Array.from(
      overlayElement.querySelectorAll('.moe-dropdown__group-label'),
    ).map((label) => label.textContent?.trim());
    const options = Array.from(
      overlayElement.querySelectorAll<HTMLElement>(
        '.moe-dropdown__tree-item[role="treeitem"]',
      ),
    );

    expect(labels).toEqual(['Active team', 'Locked team']);
    const groupSections = overlayElement.querySelectorAll(
      '.moe-dropdown__group',
    );
    expect(groupSections).toHaveLength(2);
    expect(groupSections[0].getAttribute('role')).toBe('group');
    expect(groupSections[0].hasAttribute('aria-expanded')).toBe(false);
    groupSections[0]
      .querySelector<HTMLElement>('.moe-dropdown__group-label')
      ?.click();
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-activedescendant')).toContain('delta');
    expect(
      overlayElement.querySelector('#' + trigger().id + '-item-delta'),
    ).not.toBeNull();
    expect(
      options
        .find((option) => option.textContent?.includes('Echo'))
        ?.getAttribute('aria-disabled'),
    ).toBe('true');
    expect(
      options
        .find((option) => option.textContent?.includes('Foxtrot'))
        ?.getAttribute('aria-disabled'),
    ).toBe('true');
  });

  it('searches a static section and selects a nested child', () => {
    fixture.componentRef.setInput('items', [OPTIONS[0]]);
    fixture.componentRef.setInput('groups', TREE_GROUPS);
    fixture.componentRef.setInput('searchable', true);
    openDropdown();

    expect(overlayElement.querySelector('[role="tree"]')).not.toBeNull();
    expect(trigger().getAttribute('aria-haspopup')).toBe('tree');
    expect(
      overlayElement.querySelector('#' + trigger().id + '-item-alpha'),
    ).not.toBeNull();

    const search = searchInput();
    search.value = 'Delta';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(
      overlayElement.querySelector('.moe-dropdown__group-label')?.textContent,
    ).toContain('Active team');
    expect(
      overlayElement.querySelector('#' + trigger().id + '-item-delta')
        ?.textContent,
    ).toContain('Delta');
    expect(overlayElement.textContent).not.toContain('Alpha');
    overlayElement
      .querySelector<HTMLElement>(
        '#' + trigger().id + '-item-delta .moe-dropdown__tree-row',
      )
      ?.click();
    fixture.detectChanges();

    expect(component.value).toBe('delta');
    expect(trigger().textContent).toContain('Delta');
  });

  it('uses RTL horizontal arrows to enter and collapse an umbrella group', () => {
    fixture.nativeElement.style.direction = 'rtl';
    fixture.componentRef.setInput('items', []);
    fixture.componentRef.setInput('groups', TREE_GROUPS);
    openDropdown();

    const key = (name: string) => {
      trigger().dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true }),
      );
      fixture.detectChanges();
    };
    expect(trigger().getAttribute('aria-activedescendant')).toContain(
      'umbrella',
    );
    key('ArrowLeft');
    expect(
      overlayElement
        .querySelector('#' + trigger().id + '-item-umbrella')
        ?.getAttribute('aria-expanded'),
    ).toBe('true');
    key('ArrowLeft');
    expect(trigger().getAttribute('aria-activedescendant')).toContain('delta');
    key('ArrowRight');
    expect(trigger().getAttribute('aria-activedescendant')).toContain(
      'umbrella',
    );
    key('ArrowRight');
    expect(
      overlayElement
        .querySelector('#' + trigger().id + '-item-umbrella')
        ?.getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('keeps the tree panel inside a narrow viewport without excessive width', async () => {
    fixture.componentRef.setInput('items', []);
    fixture.componentRef.setInput('groups', GROUPS);
    vi.spyOn(trigger(), 'getBoundingClientRect').mockReturnValue({
      width: 340,
      height: 32,
      x: 0,
      y: 0,
      top: 0,
      right: 340,
      bottom: 32,
      left: 0,
      toJSON: () => ({}),
    } as DOMRect);
    vi.stubGlobal('innerWidth', 320);
    openDropdown();
    await Promise.resolve();
    let pane = overlayElement.querySelector('.cdk-overlay-pane') as HTMLElement;
    expect(pane.style.width).toBe('304px');

    trigger().click();
    fixture.detectChanges();
    vi.stubGlobal('innerWidth', 1280);
    openDropdown();
    await Promise.resolve();
    pane = overlayElement.querySelector('.cdk-overlay-pane') as HTMLElement;
    expect(pane.style.width).toBe('340px');
  });

  it('matches the trigger width for small and wide tree triggers', async () => {
    fixture.componentRef.setInput('items', []);
    fixture.componentRef.setInput('groups', GROUPS);
    let width = 200;
    vi.spyOn(trigger(), 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          width,
          height: 32,
          x: 0,
          y: 0,
          top: 0,
          right: width,
          bottom: 32,
          left: 0,
          toJSON: () => ({}),
        }) as DOMRect,
    );
    vi.stubGlobal('innerWidth', 1280);
    openDropdown();
    await Promise.resolve();
    let pane = overlayElement.querySelector('.cdk-overlay-pane') as HTMLElement;
    expect(pane.style.width).toBe('200px');

    trigger().click();
    fixture.detectChanges();
    width = 600;
    openDropdown();
    await Promise.resolve();
    pane = overlayElement.querySelector('.cdk-overlay-pane') as HTMLElement;
    expect(pane.style.width).toBe('600px');
  });

  it('reopens at the selected nested leaf and scrolls it into view', async () => {
    fixture.componentRef.setInput('items', []);
    fixture.componentRef.setInput('groups', TREE_GROUPS);
    openDropdown();
    await Promise.resolve();

    // Expand the classification, then select its child.
    overlayElement
      .querySelector<HTMLElement>('.moe-dropdown__tree-row')
      ?.click();
    fixture.detectChanges();
    overlayElement
      .querySelector<HTMLElement>(
        `#${trigger().id}-item-delta .moe-dropdown__tree-row`,
      )
      ?.click();
    fixture.detectChanges();
    expect(component.value).toBe('delta');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    await Promise.resolve();

    // The selected path must be visible and active on reopening, not just stored.
    openDropdown();
    const panel = overlayElement.querySelector<HTMLElement>(
      '.moe-dropdown__panel',
    );
    const selected = overlayElement.querySelector<HTMLElement>(
      `#${trigger().id}-item-delta`,
    );
    expect(panel).not.toBeNull();
    expect(selected).not.toBeNull();
    expect(selected?.getAttribute('aria-selected')).toBe('true');
    expect(trigger().getAttribute('aria-activedescendant')).toBe(selected?.id);
    expect(
      overlayElement.querySelector('.moe-dropdown__group-label')?.textContent,
    ).toContain('Active team');

    if (!panel || !selected) throw new Error('Expected selected tree row');
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 300,
      height: 200,
    } as DOMRect);
    vi.spyOn(selected, 'getBoundingClientRect').mockReturnValue({
      top: 420,
      bottom: 450,
      height: 30,
    } as DOMRect);

    // Overlay attach schedules layout and then a panel-only scroll.
    await Promise.resolve();
    await Promise.resolve();
    expect(panel.scrollTop).toBeGreaterThan(0);
  });

  it('filters and highlights searchable options without accents', () => {
    fixture.componentRef.setInput('searchable', true);
    openDropdown();

    const search = searchInput();
    search.value = 'cafe';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    const options = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    );

    expect(options).toHaveLength(1);
    expect(options[0].textContent).toContain('Café');
    expect(options[0].querySelector('mark')?.textContent?.trim()).toBe('Café');
  });

  it('shows the no-results message for an unmatched search', () => {
    fixture.componentRef.setInput('searchable', true);
    fixture.componentRef.setInput('noResultsLabel', 'Nothing found');
    openDropdown();

    const search = searchInput();
    search.value = 'missing';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    expect(
      overlayElement.querySelector('.moe-dropdown__empty')?.textContent,
    ).toContain('Nothing found');
  });

  it('supports keyboard navigation while skipping unavailable options', () => {
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-activedescendant')).toContain('alpha');

    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-activedescendant')).toContain('cafe');

    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(trigger().textContent).toContain('Café');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on Escape without changing the value', () => {
    fixture.componentRef.setInput('value', 'alpha');
    openDropdown();

    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(component.value).toBe('alpha');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('MoeDropdown ControlValueAccessor', () => {
  let fixture: ComponentFixture<FormHost>;
  let host: FormHost;
  let overlayContainer: OverlayContainer;
  let overlayElement: HTMLElement;

  const trigger = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('.moe-dropdown__trigger');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormHost],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);
    overlayElement = overlayContainer.getContainerElement();
    fixture = TestBed.createComponent(FormHost);
    host = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    overlayContainer.ngOnDestroy();
  });

  it('renders and responds to FormControl values', async () => {
    expect(trigger().textContent).toContain('Alpha');

    host.control.setValue('cafe');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(trigger().textContent).toContain('Café');
  });

  it('updates the FormControl when an option is selected', () => {
    trigger().click();
    fixture.detectChanges();

    const cafeOption = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    ).find((option) => option.textContent?.includes('Café'));

    cafeOption?.click();
    fixture.detectChanges();

    expect(host.control.value).toBe('cafe');
  });

  it('marks the FormControl as touched on blur', () => {
    expect(host.control.touched).toBe(false);

    trigger().dispatchEvent(new Event('blur'));

    expect(host.control.touched).toBe(true);
  });

  it('follows the FormControl disabled state', async () => {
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
