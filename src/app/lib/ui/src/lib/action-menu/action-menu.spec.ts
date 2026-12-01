import { OverlayContainer } from '@angular/cdk/overlay';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MoeActionMenu, MoeActionMenuItem } from './action-menu';

@Component({
  imports: [MoeActionMenu, MoeActionMenuItem],
  template: `
    <moe-action-menu
      [disabled]="disabled()"
      [align]="align()"
      ariaLabel="Row actions"
      menuLabel="Available actions"
    >
      <span moeActionMenuTrigger>Actions</span>
      <button moeActionMenuItem value="edit" type="button">Edit</button>
      <button
        moeActionMenuItem
        value="compact"
        type="button"
        role="menuitemcheckbox"
        [checked]="compact()"
        [attr.aria-checked]="compact()"
      >
        Compact rows
      </button>
      <button
        moeActionMenuItem
        value="list"
        type="button"
        role="menuitemradio"
        [checked]="listView()"
        [attr.aria-checked]="listView()"
      >
        List view
      </button>
      <button moeActionMenuItem value="delete" type="button" tone="danger">
        Delete
      </button>
    </moe-action-menu>
  `,
})
class TestHost {
  readonly disabled = signal(false);
  readonly compact = signal(true);
  readonly listView = signal(false);
  readonly align = signal<'start' | 'end'>('end');
}

describe('MoeActionMenu', () => {
  let fixture: ComponentFixture<TestHost>;
  let host: TestHost;
  let menu: MoeActionMenu;
  let overlayContainer: OverlayContainer;
  let overlayElement: HTMLElement;

  const trigger = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('.moe-action-menu__trigger');

  const openMenu = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHost],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);
    overlayElement = overlayContainer.getContainerElement();
    fixture = TestBed.createComponent(TestHost);
    host = fixture.componentInstance;
    fixture.detectChanges();
    menu = fixture.debugElement.query(
      By.directive(MoeActionMenu),
    ).componentInstance;
  });

  afterEach(() => {
    overlayContainer.ngOnDestroy();
  });

  it('renders an accessible trigger', () => {
    const triggerElement = trigger();

    expect(triggerElement.type).toBe('button');
    expect(triggerElement.getAttribute('aria-label')).toBe('Row actions');
    expect(triggerElement.getAttribute('aria-expanded')).toBe('false');
  });

  it('renders projected Angular Aria menu items in the overlay', () => {
    openMenu();

    const items = overlayElement.querySelectorAll('.moe-action-menu__item');

    expect(items).toHaveLength(4);
    expect(items[0].getAttribute('role')).toBe('menuitem');
    expect(items[3].classList).toContain('is-danger');
  });

  it('reflects checkbox and radio checked state', () => {
    openMenu();

    const checkbox = overlayElement.querySelector(
      '[role="menuitemcheckbox"]',
    ) as HTMLButtonElement;
    const radio = overlayElement.querySelector(
      '[role="menuitemradio"]',
    ) as HTMLButtonElement;

    expect(checkbox.getAttribute('aria-checked')).toBe('true');
    expect(checkbox.classList).toContain('is-checked');
    expect(radio.getAttribute('aria-checked')).toBe('false');

    host.compact.set(false);
    host.listView.set(true);
    fixture.detectChanges();

    expect(checkbox.getAttribute('aria-checked')).toBe('false');
    expect(checkbox.classList).not.toContain('is-checked');
    expect(radio.getAttribute('aria-checked')).toBe('true');
    expect(radio.classList).toContain('is-checked');
  });

  it('disables the trigger', () => {
    host.disabled.set(true);
    fixture.detectChanges();

    expect(trigger().disabled).toBe(true);
    trigger().click();
    fixture.detectChanges();
    expect(overlayElement.querySelector('.moe-action-menu__panel')).toBeNull();
  });

  it('uses the requested alignment before its horizontal fallback', () => {
    type MenuWithPositions = MoeActionMenu & {
      positions: readonly { originX: string; overlayX: string }[];
    };

    const positions = (menu as unknown as MenuWithPositions).positions;

    expect(positions[0].originX).toBe('end');
    expect(positions[0].overlayX).toBe('end');
    expect(positions[1].originX).toBe('start');

    expect(positions[1].overlayX).toBe('start');
  });
});
