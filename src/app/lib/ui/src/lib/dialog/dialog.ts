import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  ViewEncapsulation,
  booleanAttribute,
  inject,
} from '@angular/core';
import { Dialog, DialogModule, DialogRef } from '@angular/cdk/dialog';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  tablerAlertTriangle,
  tablerCircleCheck,
  tablerInfoCircle,
  tablerTrash,
  tablerX,
} from '@ng-icons/tabler-icons';

import { MoeButton, type MoeButtonTone } from '../button/button';

export type MoeDialogTone =
  | 'default'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info';

export type MoeDialogSize = 'sm' | 'md' | 'lg';

export type MoeDialogDirection = 'ltr' | 'rtl' | 'auto';

export type MoeDialogRole = 'dialog' | 'alertdialog';

export type MoeDialogIcon =
  | 'tablerInfoCircle'
  | 'tablerAlertTriangle'
  | 'tablerCircleCheck'
  | 'tablerTrash';

export type MoeDialogCloseReason =
  | 'confirm'
  | 'cancel'
  | 'close'
  | 'backdrop'
  | 'escape'
  | 'programmatic';

export interface MoeDialogClosedEvent {
  readonly reason: MoeDialogCloseReason;
}

interface MoeDialogInternalClose {
  readonly reason: MoeDialogCloseReason;
  readonly emitOpenChange: boolean;
}

const TONE_ICONS: Record<MoeDialogTone, MoeDialogIcon> = {
  default: 'tablerInfoCircle',
  danger: 'tablerAlertTriangle',
  success: 'tablerCircleCheck',
  warning: 'tablerAlertTriangle',
  info: 'tablerInfoCircle',
};

const DIALOG_EXIT_FALLBACK_MS = 220;

let nextDialogId = 0;

@Component({
  selector: 'moe-dialog',
  standalone: true,

  imports: [DialogModule, MoeButton, NgIcon],

  providers: [
    provideIcons({
      tablerAlertTriangle,
      tablerCircleCheck,
      tablerInfoCircle,
      tablerTrash,
      tablerX,
    }),
  ],

  host: {
    'data-moe-component': 'dialog',
  },

  templateUrl: './dialog.html',
  styleUrl: './dialog.css',

  /*
   * The CDK backdrop and overlay pane live outside this component's host.
   * Keeping these very specific BEM selectors global lets the component own
   * the visual styling of both its card and its CDK backdrop.
   */
  encapsulation: ViewEncapsulation.None,

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoeDialog implements AfterViewInit, OnChanges, OnDestroy {
  private readonly document = inject(DOCUMENT);

  private readonly cdr = inject(ChangeDetectorRef);

  private readonly dialogService = inject(Dialog);

  private readonly viewContainerRef = inject(ViewContainerRef);

  private destroyed = false;

  @ViewChild('dialogTemplate', {
    static: true,
  })
  private dialogTemplate?: TemplateRef<unknown>;

  private dialogRef: DialogRef<MoeDialogInternalClose> | null = null;

  /*
   * ---------------------------------------------------------
   * State
   * ---------------------------------------------------------
   */

  @Input({
    transform: booleanAttribute,
  })
  open = false;

  @Input({
    transform: booleanAttribute,
  })
  loading = false;

  /*
   * ---------------------------------------------------------
   * Content
   * ---------------------------------------------------------
   */

  @Input({
    required: true,
  })
  title = '';

  @Input()
  description: string | null = null;

  @Input()
  errorMessage: string | null = null;

  /*
   * ---------------------------------------------------------
   * Appearance
   * ---------------------------------------------------------
   */

  @Input()
  tone: MoeDialogTone = 'default';

  @Input()
  size: MoeDialogSize = 'md';

  @Input()
  direction: MoeDialogDirection = 'auto';

  @Input()
  role: MoeDialogRole = 'dialog';

  @Input()
  icon: MoeDialogIcon | null = null;

  @Input({
    transform: booleanAttribute,
  })
  showIcon = true;

  /*
   * ---------------------------------------------------------
   * Actions
   * ---------------------------------------------------------
   */

  @Input()
  confirmLabel = 'Confirm';

  @Input()
  cancelLabel = 'Cancel';

  @Input()
  closeLabel = 'Close dialog';

  @Input({
    transform: booleanAttribute,
  })
  showConfirm = true;

  @Input({
    transform: booleanAttribute,
  })
  showCancel = true;

  @Input({
    transform: booleanAttribute,
  })
  showCloseButton = true;

  @Input({
    transform: booleanAttribute,
  })
  confirmDisabled = false;

  /*
   * ---------------------------------------------------------
   * Closing behavior
   * ---------------------------------------------------------
   */

  @Input({
    transform: booleanAttribute,
  })
  closeOnBackdrop = true;

  @Input({
    transform: booleanAttribute,
  })
  closeOnEscape = true;

  @Input({
    transform: booleanAttribute,
  })
  closeOnConfirm = true;

  /*
   * ---------------------------------------------------------
   * Outputs
   * ---------------------------------------------------------
   */

  @Output()
  readonly openChange = new EventEmitter<boolean>();

  @Output()
  readonly opened = new EventEmitter<void>();

  @Output()
  readonly confirmed = new EventEmitter<void>();

  @Output()
  readonly cancelled = new EventEmitter<void>();

  @Output()
  readonly closed = new EventEmitter<MoeDialogClosedEvent>();

  /*
   * ---------------------------------------------------------
   * IDs
   * ---------------------------------------------------------
   */

  protected readonly dialogId = `moe-dialog-${++nextDialogId}`;

  protected readonly titleId = `${this.dialogId}-title`;

  protected readonly descriptionId = `${this.dialogId}-description`;

  protected readonly errorId = `${this.dialogId}-error`;

  /*
   * ---------------------------------------------------------
   * Internal state
   * ---------------------------------------------------------
   */

  protected closing = false;

  private viewReady = false;

  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  private pendingClose: MoeDialogInternalClose | null = null;

  /*
   * ---------------------------------------------------------
   * Derived state
   * ---------------------------------------------------------
   */

  protected get resolvedIcon(): MoeDialogIcon {
    return this.icon ?? TONE_ICONS[this.tone];
  }

  protected get confirmTone(): MoeButtonTone {
    return this.tone;
  }

  protected get isConfirmDisabled(): boolean {
    return this.confirmDisabled || this.loading;
  }

  protected get ariaDescription(): string | null {
    const ids = [
      this.description?.trim() ? this.descriptionId : null,

      this.errorMessage?.trim() ? this.errorId : null,
    ].filter((id): id is string => Boolean(id));

    return ids.length ? ids.join(' ') : null;
  }

  /*
   * ---------------------------------------------------------
   * Lifecycle
   * ---------------------------------------------------------
   */

  ngAfterViewInit(): void {
    this.viewReady = true;

    this.syncDialogState();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.viewReady) {
      return;
    }

    if (changes['open']) {
      this.syncDialogState();

      return;
    }

    if (this.dialogRef) {
      this.syncContainerAttributes();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;

    this.pendingClose = null;

    this.clearCloseTimer();

    const ref = this.dialogRef;

    this.dialogRef = null;

    ref?.close();
  }

  /*
   * ---------------------------------------------------------
   * Public API
   * ---------------------------------------------------------
   */

  show(): void {
    if (this.open && !this.closing && this.dialogRef) {
      return;
    }

    this.open = true;

    this.openChange.emit(true);

    if (this.viewReady) {
      this.syncDialogState();
    }

    this.cdr.markForCheck();
  }

  close(reason: MoeDialogCloseReason = 'programmatic'): void {
    this.beginClose(reason);
  }

  /*
   * ---------------------------------------------------------
   * Template actions
   * ---------------------------------------------------------
   */

  protected onConfirm(): void {
    if (this.isConfirmDisabled || this.closing) {
      return;
    }

    this.confirmed.emit();

    if (this.closeOnConfirm) {
      this.beginClose('confirm');
    }
  }

  protected onCancel(): void {
    if (this.loading || this.closing) {
      return;
    }

    this.cancelled.emit();

    this.beginClose('cancel');
  }

  protected onCloseButton(): void {
    if (this.loading || this.closing) {
      return;
    }

    this.beginClose('close');
  }

  protected onSurfaceAnimationEnd(event: AnimationEvent): void {
    if (
      event.target !== event.currentTarget ||
      event.animationName !== 'cqms-fall-out'
    ) {
      return;
    }

    this.finishPendingClose();
  }

  /*
   * ---------------------------------------------------------
   * Open / close
   * ---------------------------------------------------------
   */

  private syncDialogState(): void {
    if (this.open) {
      /*
       * Reopening while a close animation is pending.
       */
      this.clearCloseTimer();

      this.pendingClose = null;

      if (this.closing) {
        this.closing = false;

        this.setBackdropClosing(false);

        this.cdr.markForCheck();
      }

      this.showDialog();

      this.syncContainerAttributes();

      return;
    }

    if (this.dialogRef) {
      this.beginClose('programmatic', false);
    }
  }

  private showDialog(): void {
    const template = this.dialogTemplate;

    if (!template || this.dialogRef) {
      return;
    }

    const ref = this.dialogService.open<MoeDialogInternalClose>(template, {
      id: this.dialogId,

      role: this.role,

      /*
       * CDK now owns the modal layer, focus trap and backdrop.
       * We keep disableClose=true because this component must run its own
       * loading checks, close reasons and exit animation before disposal.
       */
      hasBackdrop: true,

      backdropClass: 'moe-dialog__backdrop',

      panelClass: 'moe-dialog-overlay-pane',

      disableClose: true,

      autoFocus: false,

      restoreFocus: true,

      ariaLabelledBy: this.titleId,

      ariaDescribedBy: this.ariaDescription,

      /*
       * Keeping ariaModal off matches the CDK/Material approach for dialogs
       * that can contain other overlay-based controls such as selects,
       * date-pickers and menus.
       */
      ariaModal: false,

      direction: this.direction === 'auto' ? undefined : this.direction,

      maxWidth: 'none',

      maxHeight: 'none',

      viewContainerRef: this.viewContainerRef,
    });

    this.dialogRef = ref;

    ref.backdropClick.subscribe((event) => {
      if (
        ref !== this.dialogRef ||
        this.closing ||
        this.loading ||
        !this.closeOnBackdrop
      ) {
        return;
      }

      event.preventDefault();

      this.beginClose('backdrop');
    });

    ref.keydownEvents.subscribe((event) => {
      if (
        ref !== this.dialogRef ||
        event.key !== 'Escape' ||
        event.defaultPrevented
      ) {
        return;
      }

      event.preventDefault();

      event.stopPropagation();

      if (this.closing || this.loading || !this.closeOnEscape) {
        return;
      }

      this.beginClose('escape');
    });

    ref.closed.subscribe((result) => {
      this.handleDialogClosed(ref, result);
    });

    /*
     * CDK has already attached the dialog into the overlay stack.
     * Move focus according to this component's existing priority.
     */
    queueMicrotask(() => {
      this.syncContainerAttributes();

      this.focusInitialAction();
    });

    this.opened.emit();
  }

  private focusInitialAction(): void {
    const dialog = this.getDialogElement();

    if (!dialog || this.closing || this.destroyed) {
      return;
    }

    /*
     * Initial-focus priority:
     *
     * 1. Cancel
     * 2. Confirm
     * 3. Close
     * 4. Dialog itself
     *
     * Only enabled controls are considered.
     */
    const cancelButton = dialog.querySelector<HTMLButtonElement>(
      '.moe-dialog__action--cancel button:not(:disabled)',
    );

    if (cancelButton) {
      cancelButton.focus({
        preventScroll: true,
      });

      return;
    }

    const confirmButton = dialog.querySelector<HTMLButtonElement>(
      '.moe-dialog__action--confirm button:not(:disabled)',
    );

    if (confirmButton) {
      confirmButton.focus({
        preventScroll: true,
      });

      return;
    }

    const closeButton = dialog.querySelector<HTMLButtonElement>(
      '.moe-dialog__close:not(:disabled)',
    );

    if (closeButton) {
      closeButton.focus({
        preventScroll: true,
      });

      return;
    }

    dialog.focus({
      preventScroll: true,
    });
  }

  private beginClose(
    reason: MoeDialogCloseReason,

    emitOpenChange = true,
  ): void {
    if (!this.dialogRef || this.closing) {
      return;
    }

    this.closing = true;

    this.pendingClose = {
      reason,
      emitOpenChange,
    };

    this.setBackdropClosing(true);

    this.cdr.markForCheck();

    this.clearCloseTimer();

    if (this.prefersReducedMotion()) {
      this.finishPendingClose();

      return;
    }

    this.closeTimer = setTimeout(() => {
      this.finishPendingClose();
    }, DIALOG_EXIT_FALLBACK_MS);
  }

  private finishPendingClose(): void {
    const pendingClose = this.pendingClose;

    if (!pendingClose) {
      return;
    }

    this.pendingClose = null;

    this.finishClose(pendingClose);
  }

  private finishClose(result: MoeDialogInternalClose): void {
    this.clearCloseTimer();

    const ref = this.dialogRef;

    if (!ref) {
      return;
    }

    ref.close(result);
  }

  private handleDialogClosed(
    ref: DialogRef<MoeDialogInternalClose>,

    result: MoeDialogInternalClose | undefined,
  ): void {
    if (ref !== this.dialogRef) {
      return;
    }

    this.dialogRef = null;

    this.clearCloseTimer();

    this.pendingClose = null;

    this.closing = false;

    this.open = false;

    if (this.destroyed) {
      return;
    }

    this.cdr.markForCheck();

    const closeResult: MoeDialogInternalClose = result ?? {
      reason: 'programmatic',
      emitOpenChange: true,
    };

    if (closeResult.emitOpenChange) {
      this.openChange.emit(false);
    }

    this.closed.emit({
      reason: closeResult.reason,
    });
  }

  /*
   * ---------------------------------------------------------
   * CDK overlay helpers
   * ---------------------------------------------------------
   */

  private getDialogElement(): HTMLElement | null {
    return (
      this.dialogRef?.overlayRef.overlayElement.querySelector<HTMLElement>(
        '.moe-dialog',
      ) ?? null
    );
  }

  private getDialogContainer(): HTMLElement | null {
    return (
      this.dialogRef?.overlayRef.overlayElement.querySelector<HTMLElement>(
        '.cdk-dialog-container',
      ) ?? null
    );
  }

  private syncContainerAttributes(): void {
    const container = this.getDialogContainer();

    if (!container) {
      return;
    }

    container.setAttribute('role', this.role);

    container.setAttribute('aria-labelledby', this.titleId);

    const description = this.ariaDescription;

    if (description) {
      container.setAttribute('aria-describedby', description);
    } else {
      container.removeAttribute('aria-describedby');
    }

    if (this.loading) {
      container.setAttribute('aria-busy', 'true');
    } else {
      container.removeAttribute('aria-busy');
    }

    if (this.direction === 'auto') {
      container.removeAttribute('dir');
    } else {
      container.setAttribute('dir', this.direction);
    }
  }

  private setBackdropClosing(closing: boolean): void {
    this.dialogRef?.overlayRef.backdropElement?.classList.toggle(
      'moe-dialog__backdrop--closing',
      closing,
    );
  }

  /*
   * ---------------------------------------------------------
   * Helpers
   * ---------------------------------------------------------
   */

  private prefersReducedMotion(): boolean {
    return Boolean(
      this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)')
        .matches,
    );
  }

  private clearCloseTimer(): void {
    if (this.closeTimer === null) {
      return;
    }

    clearTimeout(this.closeTimer);

    this.closeTimer = null;
  }
}
