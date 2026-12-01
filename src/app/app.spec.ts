import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('starter application', () => {
  it('renders the navigation layout with an empty home page', async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    const layout = root.querySelector('app-layout');
    const main = layout?.querySelector('main');
    expect(layout).not.toBeNull();
    expect(layout?.querySelector('app-header')).not.toBeNull();
    expect(layout?.querySelector('app-sidebar')).not.toBeNull();
    expect(layout?.querySelector('app-footer')).not.toBeNull();
    expect(main?.querySelector('app-home-page')).not.toBeNull();
    expect(main?.textContent?.trim()).toBe('');
  });
});
