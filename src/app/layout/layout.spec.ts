import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LayoutComponent } from './layout';

@Component({ template: '' })
class RouteStub {}

describe('LayoutComponent navigation', () => {
  let fixture: ComponentFixture<LayoutComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [provideRouter([
        { path: '', component: RouteStub },
      ])],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutComponent);
    element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    element.remove();
    document.body.style.overflow = '';
  });

  it('opens the mobile drawer, traps the page, and restores focus on Escape', async () => {
    const opener = element.querySelector<HTMLButtonElement>('app-header button')!;
    opener.focus();
    opener.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(element.querySelector('app-sidebar')?.getAttribute('role')).toBe('dialog');
    expect(element.querySelector('.moe-layout')?.hasAttribute('inert')).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.activeElement?.id).toBe('sidebar-close');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(element.querySelector('app-sidebar')?.hasAttribute('role')).toBe(false);
    expect(element.querySelector('.moe-layout')?.hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(opener);
  });

  it('marks the home link active even when the route has query parameters', async () => {
    await TestBed.inject(Router).navigateByUrl('/?view=all');
    fixture.detectChanges();
    await fixture.whenStable();

    const links = element.querySelectorAll<HTMLAnchorElement>('#sidebar_menu a');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('aria-current')).toBe('page');
  });

  it('keeps the sidebar and content column in sync when the rail is collapsed', () => {
    element.querySelector<HTMLButtonElement>('#sidebar_toggle')!.click();
    fixture.detectChanges();

    expect(element.querySelector('app-sidebar')?.classList.contains('is-collapsed')).toBe(true);
    expect(element.querySelector('.moe-layout')?.classList.contains('sidebar-collapsed')).toBe(true);
    expect(element.querySelector('#sidebar_toggle')?.getAttribute('aria-expanded')).toBe('false');
  });
});
