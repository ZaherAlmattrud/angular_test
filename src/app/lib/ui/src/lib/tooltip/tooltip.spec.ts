import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MoeTooltip } from './tooltip';

@Component({
  imports: [MoeTooltip],
  template: `
    <button [moeTooltip]="text" [moeTooltipDisabled]="disabled">Target</button>
  `,
})
class TooltipHost {
  text = 'Helpful information';
  disabled = false;
}

describe('MoeTooltip', () => {
  let fixture: ComponentFixture<TooltipHost>;
  let component: TooltipHost;
  let ownerDocument: Document;

  const trigger = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('button');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TooltipHost],
    }).compileComponents();

    fixture = TestBed.createComponent(TooltipHost);
    component = fixture.componentInstance;
    ownerDocument = fixture.nativeElement.ownerDocument;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('renders above component overlays and describes the trigger', () => {
    trigger().click();
    fixture.detectChanges();

    const tooltip =
      ownerDocument.body.querySelector<HTMLElement>('[role="tooltip"]');

    expect(tooltip?.textContent).toContain('Helpful information');
    expect(trigger().getAttribute('aria-describedby')).toBe(tooltip?.id);
    expect(tooltip?.style.position).toBe('fixed');
    expect(tooltip?.style.zIndex).toBe('2147483647');
  });

  it('closes on mouse leave and removes its description', () => {
    trigger().click();
    trigger().dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).toBeNull();
    expect(trigger().hasAttribute('aria-describedby')).toBe(false);
  });

  it.each(['scroll', 'resize'] as const)(
    'destroys the tooltip on %s',
    (eventName) => {
      trigger().click();

      const eventTarget =
        eventName === 'scroll' ? ownerDocument : ownerDocument.defaultView;
      eventTarget?.dispatchEvent(new Event(eventName));
      fixture.detectChanges();

      expect(ownerDocument.body.querySelector('[role="tooltip"]')).toBeNull();
      expect(trigger().hasAttribute('aria-describedby')).toBe(false);
    },
  );

  it('opens again when a focused touch target is tapped after scrolling', () => {
    trigger().focus();
    fixture.detectChanges();

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).not.toBeNull();

    ownerDocument.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).toBeNull();
    expect(ownerDocument.activeElement).toBe(trigger());

    trigger().click();
    fixture.detectChanges();

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).not.toBeNull();
  });

  it('waits 750 ms before showing on hover', () => {
    vi.useFakeTimers();

    trigger().dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(749);

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).toBeNull();

    vi.advanceTimersByTime(1);

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).not.toBeNull();
  });

  it('cancels a pending hover tooltip when the pointer leaves', () => {
    vi.useFakeTimers();

    trigger().dispatchEvent(new MouseEvent('mouseenter'));
    trigger().dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(750);

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).toBeNull();
  });

  it('does not open when disabled', () => {
    component.disabled = true;
    fixture.detectChanges();

    trigger().dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect(ownerDocument.body.querySelector('[role="tooltip"]')).toBeNull();
  });
});
