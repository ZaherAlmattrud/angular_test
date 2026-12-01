import { DOCUMENT } from '@angular/common';
import {
  Directive,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  booleanAttribute,
  inject,
} from '@angular/core';

let nextTooltipId = 0;

@Directive({
  selector: '[moeTooltip]',
  standalone: true,
  host: {
    '(mouseenter)': 'scheduleHoverShow()',
    '(mouseleave)': 'hide()',
    '(focusin)': 'show()',
    '(focusout)': 'hide()',
    '(click)': 'show()',
    '(keydown.escape)': 'hide()',
  },
})
export class MoeTooltip implements OnChanges, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  @Input() moeTooltip: string | null = null;
  @Input({ transform: booleanAttribute }) moeTooltipDisabled = false;

  private readonly tooltipId = `moe-tooltip-${++nextTooltipId}`;
  private tooltipElement: HTMLElement | null = null;
  private hoverTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly dismiss = (): void => this.hide();

  ngOnChanges(): void {
    if (this.moeTooltipDisabled || !this.moeTooltip?.trim()) {
      this.hide();
      return;
    }

    if (this.tooltipElement) {
      this.tooltipElement.textContent = this.moeTooltip.trim();
      this.updatePosition();
    }
  }

  ngOnDestroy(): void {
    this.hide();
  }

  protected scheduleHoverShow(): void {
    this.clearHoverTimer();

    if (this.moeTooltipDisabled || !this.moeTooltip?.trim()) {
      return;
    }

    this.hoverTimer = setTimeout(() => {
      this.hoverTimer = null;
      this.show();
    }, 750);
  }

  protected show(): void {
    this.clearHoverTimer();

    const text = this.moeTooltip?.trim();

    if (!text || this.moeTooltipDisabled || this.tooltipElement) {
      return;
    }

    const tooltip = this.document.createElement('span');
    const view = this.document.defaultView;
    const hostDirection = view?.getComputedStyle(
      this.elementRef.nativeElement,
    ).direction;

    tooltip.id = this.tooltipId;
    tooltip.className = 'moe-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.setAttribute('dir', hostDirection === 'rtl' ? 'rtl' : 'ltr');
    tooltip.textContent = text;

    Object.assign(tooltip.style, {
      position: 'fixed',
      inset: 'auto',
      zIndex: '2147483647',

      display: 'block',

      width: 'max-content',
      maxWidth: 'min(15rem, calc(100vw - 1rem))',

      padding: '0.375rem 0.5rem',

      /*
       * Light:
       *   gold / emphasis border
       *
       * Dark:
       *   neutral border
       */
      border:
        '1px solid light-dark(' +
        'var(--emphasis-border, #c89b3c), ' +
        'var(--border-strong, #525252)' +
        ')',

      borderRadius: 'var(--radius-sm, 0.25rem)',

      /*
       * Light:
       *   normal floating surface
       *
       * Dark:
       *   muted surface
       */
      background:
        'light-dark(' +
        'var(--popover, var(--surface-elevated, #fff)), ' +
        'var(--surface-muted, #262626)' +
        ')',

      color: 'var(--popover-foreground, var(--foreground, #171717))',

      fontFamily: 'inherit',
      fontSize: '0.6875rem',
      fontWeight: '500',
      lineHeight: '1.4',

      textAlign: 'start',

      whiteSpace: 'pre-line',
      overflowWrap: 'anywhere',

      pointerEvents: 'none',

      visibility: 'hidden',

      boxShadow: 'var(--shadow-md, 0 8px 18px rgb(0 0 0 / 0.14))',
    });
    this.tooltipElement = tooltip;
    this.document.body.appendChild(tooltip);
    this.addDescription();
    this.updatePosition();

    view?.addEventListener('resize', this.dismiss);
    this.document.addEventListener('scroll', this.dismiss, true);
    this.document.addEventListener('fullscreenchange', this.dismiss);
  }

  protected hide(): void {
    this.clearHoverTimer();
    this.removeDescription();

    const view = this.document.defaultView;
    view?.removeEventListener('resize', this.dismiss);
    this.document.removeEventListener('scroll', this.dismiss, true);
    this.document.removeEventListener('fullscreenchange', this.dismiss);
    this.tooltipElement?.remove();
    this.tooltipElement = null;
  }

  private clearHoverTimer(): void {
    if (this.hoverTimer !== null) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
  }

  private updatePosition(): void {
    const tooltip = this.tooltipElement;
    const view = this.document.defaultView;

    if (!tooltip || !view) {
      return;
    }

    const gap = 6;
    const viewportMargin = 8;
    const originRect = this.elementRef.nativeElement.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const viewportWidth =
      this.document.documentElement.clientWidth || view.innerWidth;
    const viewportHeight =
      this.document.documentElement.clientHeight || view.innerHeight;

    const centeredLeft =
      originRect.left + originRect.width / 2 - tooltipRect.width / 2;
    const maximumLeft = Math.max(
      viewportMargin,
      viewportWidth - tooltipRect.width - viewportMargin,
    );
    const left = Math.min(Math.max(centeredLeft, viewportMargin), maximumLeft);

    const topPosition = originRect.top - tooltipRect.height - gap;
    const bottomPosition = originRect.bottom + gap;
    const maximumTop = Math.max(
      viewportMargin,
      viewportHeight - tooltipRect.height - viewportMargin,
    );
    const top = Math.min(
      Math.max(
        topPosition >= viewportMargin ? topPosition : bottomPosition,
        viewportMargin,
      ),
      maximumTop,
    );

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
    tooltip.style.visibility = 'visible';
  }

  private addDescription(): void {
    const element = this.elementRef.nativeElement;
    const ids = new Set(
      (element.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean),
    );

    ids.add(this.tooltipId);
    element.setAttribute('aria-describedby', [...ids].join(' '));
  }

  private removeDescription(): void {
    const element = this.elementRef.nativeElement;
    const ids = (element.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter((id) => id && id !== this.tooltipId);

    if (ids.length > 0) {
      element.setAttribute('aria-describedby', ids.join(' '));
    } else {
      element.removeAttribute('aria-describedby');
    }
  }
}
