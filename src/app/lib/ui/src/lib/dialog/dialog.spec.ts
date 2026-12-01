import { DialogRef } from '@angular/cdk/dialog';
import { OverlayContainer } from '@angular/cdk/overlay';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MoeDialog,
  type MoeDialogClosedEvent,
  type MoeDialogSize,
  type MoeDialogTone,
} from './dialog';

describe('MoeDialog', () => {
  let fixture: ComponentFixture<MoeDialog>;

  let component: MoeDialog;

  let overlayContainer: OverlayContainer;

  let overlayElement: HTMLElement;

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;

  const dialog = (): HTMLElement | null =>
    overlayElement.querySelector<HTMLElement>('.moe-dialog');

  const cdkContainer = (): HTMLElement | null =>
    overlayElement.querySelector<HTMLElement>('.cdk-dialog-container');

  const backdrop = (): HTMLElement | null =>
    overlayElement.querySelector<HTMLElement>('.moe-dialog__backdrop');

  const setInput = (name: string, value: unknown): void => {
    fixture.componentRef.setInput(name, value);

    fixture.detectChanges();
  };

  const openDialog = (): void => {
    setInput('open', true);
  };

  const finishCloseAnimation = (animationName = 'cqms-fall-out'): void => {
    const surface = overlayElement.querySelector<HTMLElement>(
      '.moe-dialog__surface',
    );

    if (!surface) {
      throw new Error('Expected dialog surface.');
    }

    const event = new Event('animationend', {
      bubbles: true,
    });

    Object.defineProperty(event, 'animationName', {
      configurable: true,
      value: animationName,
    });

    surface.dispatchEvent(event);

    fixture.detectChanges();
  };

  beforeEach(async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(
        (query: string) =>
          ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as unknown as MediaQueryList,
      ),
    );

    await TestBed.configureTestingModule({
      imports: [MoeDialog],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);

    overlayElement = overlayContainer.getContainerElement();

    fixture = TestBed.createComponent(MoeDialog);

    component = fixture.componentInstance;

    fixture.componentRef.setInput('title', 'Delete record');

    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();

    overlayContainer.ngOnDestroy();

    vi.useRealTimers();

    vi.unstubAllGlobals();

    vi.restoreAllMocks();
  });

  it('renders accessible defaults and the default actions', () => {
    openDialog();

    const title =
      overlayElement.querySelector<HTMLElement>('.moe-dialog__title');

    const closeButton =
      overlayElement.querySelector<HTMLButtonElement>('.moe-dialog__close');

    const actionButtons = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>(
        '.moe-dialog__actions button',
      ),
    );

    expect(host().getAttribute('data-moe-component')).toBe('dialog');

    expect(cdkContainer()?.getAttribute('role')).toBe('dialog');

    /*
     * CDK deliberately keeps aria-modal off so sibling CDK overlays such as
     * selects, menus and date-pickers remain accessible.
     */
    expect(cdkContainer()?.getAttribute('aria-modal')).not.toBe('true');

    expect(cdkContainer()?.getAttribute('aria-labelledby')).toBe(title?.id);

    expect(cdkContainer()?.hasAttribute('aria-describedby')).toBe(false);

    expect(dialog()?.getAttribute('dir')).toBe('auto');

    expect(dialog()?.classList).toContain('moe-dialog--md');

    expect(dialog()?.classList).toContain('moe-dialog--tone-default');

    expect(title?.textContent).toContain('Delete record');

    expect(closeButton?.getAttribute('aria-label')).toBe('Close dialog');

    expect(actionButtons.map((button) => button.textContent?.trim())).toEqual([
      'Cancel',
      'Confirm',
    ]);

    expect(backdrop()).not.toBeNull();
  });

  it('connects the description and error message to the CDK dialog container', () => {
    setInput('description', 'This action changes the saved record.');

    setInput('errorMessage', 'The record could not be deleted.');

    openDialog();

    const description = overlayElement.querySelector<HTMLElement>(
      '.moe-dialog__description',
    );

    const error =
      overlayElement.querySelector<HTMLElement>('.moe-dialog__error');

    expect(cdkContainer()?.getAttribute('aria-describedby')).toBe(
      `${description?.id} ${error?.id}`,
    );

    expect(description?.textContent).toContain(
      'This action changes the saved record.',
    );

    expect(error?.getAttribute('role')).toBe('alert');

    expect(error?.textContent).toContain('The record could not be deleted.');
  });

  it('supports every documented tone and size class', () => {
    const tones: readonly MoeDialogTone[] = [
      'default',
      'danger',
      'success',
      'warning',
      'info',
    ];

    const sizes: readonly MoeDialogSize[] = ['sm', 'md', 'lg'];

    openDialog();

    for (const tone of tones) {
      setInput('tone', tone);

      expect(dialog()?.classList).toContain(`moe-dialog--tone-${tone}`);
    }

    for (const size of sizes) {
      setInput('size', size);

      expect(dialog()?.classList).toContain(`moe-dialog--${size}`);
    }
  });

  it('uses the two-column header when the status icon is hidden', () => {
    setInput('showIcon', false);

    openDialog();

    const header = overlayElement.querySelector<HTMLElement>(
      '.moe-dialog__header',
    );

    expect(header?.classList).toContain('moe-dialog__header--without-icon');

    expect(overlayElement.querySelector('.moe-dialog__icon')).toBeNull();

    expect(overlayElement.querySelector('.moe-dialog__close')).not.toBeNull();
  });

  it('opens through the public API and emits its state', () => {
    const openChange = vi.fn();

    const opened = vi.fn();

    component.openChange.subscribe(openChange);

    component.opened.subscribe(opened);

    component.show();

    fixture.detectChanges();

    expect(component.open).toBe(true);

    expect(dialog()).not.toBeNull();

    expect(openChange).toHaveBeenCalledWith(true);

    expect(opened).toHaveBeenCalledOnce();

    component.show();

    fixture.detectChanges();

    expect(opened).toHaveBeenCalledOnce();
  });

  it('emits confirm and closes after the surface exit animation', () => {
    const confirmed = vi.fn();

    const openChange = vi.fn();

    const closed = vi.fn<(event: MoeDialogClosedEvent) => void>();

    component.confirmed.subscribe(confirmed);

    component.openChange.subscribe(openChange);

    component.closed.subscribe(closed);

    openDialog();

    const confirmButton = overlayElement.querySelector<HTMLButtonElement>(
      '.moe-dialog__action--confirm button',
    );

    confirmButton?.click();

    fixture.detectChanges();

    expect(confirmed).toHaveBeenCalledOnce();

    expect(dialog()?.classList).toContain('moe-dialog--closing');

    expect(backdrop()?.classList).toContain('moe-dialog__backdrop--closing');

    expect(dialog()).not.toBeNull();

    finishCloseAnimation();

    expect(dialog()).toBeNull();

    expect(component.open).toBe(false);

    expect(openChange).toHaveBeenCalledWith(false);

    expect(closed).toHaveBeenCalledWith({
      reason: 'confirm',
    });
  });

  it('can confirm without closing', () => {
    const confirmed = vi.fn();

    const closed = vi.fn();

    component.confirmed.subscribe(confirmed);

    component.closed.subscribe(closed);

    setInput('closeOnConfirm', false);

    openDialog();

    const confirmButton = overlayElement.querySelector<HTMLButtonElement>(
      '.moe-dialog__action--confirm button',
    );

    confirmButton?.click();

    fixture.detectChanges();

    expect(confirmed).toHaveBeenCalledOnce();

    expect(closed).not.toHaveBeenCalled();

    expect(dialog()?.classList).not.toContain('moe-dialog--closing');

    expect(dialog()).not.toBeNull();
  });

  it.each([
    {
      selector: '.moe-dialog__action--cancel button',
      output: 'cancelled' as const,
      reason: 'cancel' as const,
    },
    {
      selector: '.moe-dialog__close',
      output: null,
      reason: 'close' as const,
    },
  ])('closes with the $reason reason', ({ selector, output, reason }) => {
    const cancelled = vi.fn();

    const closed = vi.fn();

    component.cancelled.subscribe(cancelled);

    component.closed.subscribe(closed);

    openDialog();

    const button = overlayElement.querySelector<HTMLButtonElement>(selector);

    button?.click();

    fixture.detectChanges();

    finishCloseAnimation();

    expect(cancelled).toHaveBeenCalledTimes(output === 'cancelled' ? 1 : 0);

    expect(closed).toHaveBeenCalledWith({
      reason,
    });
  });

  it('closes on Escape after the exit animation', () => {
    const closed = vi.fn();

    component.closed.subscribe(closed);

    openDialog();

    dialog()?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );

    fixture.detectChanges();

    expect(dialog()?.classList).toContain('moe-dialog--closing');

    finishCloseAnimation();

    expect(closed).toHaveBeenCalledWith({
      reason: 'escape',
    });
  });

  it('respects disabled Escape and backdrop closing', () => {
    const closed = vi.fn();

    component.closed.subscribe(closed);

    setInput('closeOnEscape', false);

    setInput('closeOnBackdrop', false);

    openDialog();

    dialog()?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );

    backdrop()?.click();

    fixture.detectChanges();

    expect(dialog()?.classList).not.toContain('moe-dialog--closing');

    expect(closed).not.toHaveBeenCalled();

    expect(dialog()).not.toBeNull();
  });

  it('closes after a backdrop click', () => {
    const closed = vi.fn();

    component.closed.subscribe(closed);

    openDialog();

    backdrop()?.click();

    fixture.detectChanges();

    expect(dialog()?.classList).toContain('moe-dialog--closing');

    finishCloseAnimation();

    expect(closed).toHaveBeenCalledWith({
      reason: 'backdrop',
    });
  });

  it('disables every action and ignores interaction while loading', () => {
    const confirmed = vi.fn();

    const cancelled = vi.fn();

    const closed = vi.fn();

    component.confirmed.subscribe(confirmed);

    component.cancelled.subscribe(cancelled);

    component.closed.subscribe(closed);

    setInput('loading', true);

    openDialog();

    const buttons = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>('.moe-dialog button'),
    );

    for (const button of buttons) {
      expect(button.disabled).toBe(true);

      button.click();
    }

    backdrop()?.click();

    dialog()?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );

    fixture.detectChanges();

    expect(cdkContainer()?.getAttribute('aria-busy')).toBe('true');

    expect(confirmed).not.toHaveBeenCalled();

    expect(cancelled).not.toHaveBeenCalled();

    expect(closed).not.toHaveBeenCalled();

    expect(dialog()).not.toBeNull();
  });

  it('can disable confirmation without disabling the safe actions', () => {
    setInput('confirmDisabled', true);

    openDialog();

    const actionButtons = Array.from(
      overlayElement.querySelectorAll<HTMLButtonElement>(
        '.moe-dialog__actions button',
      ),
    );

    const closeButton =
      overlayElement.querySelector<HTMLButtonElement>('.moe-dialog__close');

    expect(actionButtons[0]?.disabled).toBe(false);

    expect(actionButtons[1]?.disabled).toBe(true);

    expect(closeButton?.disabled).toBe(false);
  });

  it('focuses the dialog itself when every action is disabled', async () => {
    setInput('loading', true);

    openDialog();

    await fixture.whenStable();

    expect(document.activeElement).toBe(dialog());
  });

  it.each([
    {
      name: 'Cancel when Cancel is available',
      showCancel: true,
      showConfirm: true,
      selector: '.moe-dialog__action--cancel button',
    },
    {
      name: 'Confirm when Cancel is hidden',
      showCancel: false,
      showConfirm: true,
      selector: '.moe-dialog__action--confirm button',
    },
    {
      name: 'Close when no footer actions are available',
      showCancel: false,
      showConfirm: false,
      selector: '.moe-dialog__close',
    },
  ])(
    'focuses $name when the dialog opens',
    async ({ showCancel, showConfirm, selector }) => {
      setInput('showCancel', showCancel);

      setInput('showConfirm', showConfirm);

      openDialog();

      await fixture.whenStable();

      const expectedButton =
        overlayElement.querySelector<HTMLButtonElement>(selector);

      expect(expectedButton).not.toBeNull();

      expect(document.activeElement).toBe(expectedButton);
    },
  );

  it('uses its fallback timer if the exit animation does not finish', () => {
    vi.useFakeTimers();

    const closed = vi.fn();

    component.closed.subscribe(closed);

    openDialog();

    component.close();

    fixture.detectChanges();

    vi.advanceTimersByTime(219);

    expect(dialog()).not.toBeNull();

    vi.advanceTimersByTime(1);

    fixture.detectChanges();

    expect(dialog()).toBeNull();

    expect(closed).toHaveBeenCalledWith({
      reason: 'programmatic',
    });
  });

  it('closes immediately when reduced motion is requested', () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
    } as MediaQueryList);

    const closed = vi.fn();

    component.closed.subscribe(closed);

    openDialog();

    component.close();

    fixture.detectChanges();

    expect(dialog()).toBeNull();

    expect(closed).toHaveBeenCalledWith({
      reason: 'programmatic',
    });
  });

  it('blocks repeated Escape while loading', () => {
    setInput('loading', true);

    openDialog();

    const closed = vi.fn();

    component.closed.subscribe(closed);

    for (let i = 0; i < 3; i += 1) {
      dialog()?.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      );
    }

    expect(dialog()).not.toBeNull();

    expect(closed).not.toHaveBeenCalled();

    setInput('loading', false);

    dialog()?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );

    finishCloseAnimation();

    expect(closed).toHaveBeenCalledExactlyOnceWith({
      reason: 'escape',
    });
  });

  it('synchronizes an unexpected CDK close and can open again', () => {
    openDialog();

    const closed = vi.fn();

    component.closed.subscribe(closed);

    const ref = Reflect.get(
      component,
      'dialogRef',
    ) as DialogRef<unknown> | null;

    expect(ref).not.toBeNull();

    ref?.close();

    fixture.detectChanges();

    expect(component.open).toBe(false);

    expect(closed).toHaveBeenCalledExactlyOnceWith({
      reason: 'programmatic',
    });

    component.show();

    fixture.detectChanges();

    expect(dialog()).not.toBeNull();

    expect(component.open).toBe(true);

    expect(closed).toHaveBeenCalledOnce();
  });

  it('cancels a pending exit when reopened through the public API', () => {
    vi.useFakeTimers();

    openDialog();

    component.close();

    fixture.detectChanges();

    component.show();

    fixture.detectChanges();

    vi.advanceTimersByTime(250);

    fixture.detectChanges();

    expect(dialog()).not.toBeNull();

    expect(dialog()?.classList).not.toContain('moe-dialog--closing');

    expect(backdrop()?.classList).not.toContain(
      'moe-dialog__backdrop--closing',
    );
  });

  it('ignores unrelated animation events while closing', () => {
    openDialog();

    component.close();

    fixture.detectChanges();

    finishCloseAnimation('some-child-animation');

    expect(dialog()).not.toBeNull();
  });
});
