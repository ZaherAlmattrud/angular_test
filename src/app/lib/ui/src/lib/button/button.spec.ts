import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  MoeButton,
  MoeButtonSize,
  MoeButtonTone,
  MoeButtonVariant,
} from './button';

@Component({
  imports: [MoeButton],
  template: `
    <moe-button>
      <span moeButtonIcon data-testid="icon">+</span>
      <span moeButtonPrefix data-testid="prefix">قبل</span>
      حفظ
      <span moeButtonSuffix data-testid="suffix">بعد</span>
    </moe-button>
  `,
})
class ProjectionHost {}

describe('MoeButton', () => {
  let fixture: ComponentFixture<MoeButton>;

  const nativeButton = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('button');

  const setInput = (name: string, value: unknown): void => {
    fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoeButton, ProjectionHost],
    }).compileComponents();

    fixture = TestBed.createComponent(MoeButton);
    fixture.detectChanges();
  });

  it('uses safe defaults', () => {
    const button = nativeButton();

    expect(fixture.componentInstance.type()).toBe('button');
    expect(fixture.componentInstance.variant()).toBe('primary');
    expect(fixture.componentInstance.tone()).toBe('default');
    expect(fixture.componentInstance.size()).toBe('sm');
    expect(button.type).toBe('button');
    expect(button.classList).toContain('moe-button--primary');
    expect(button.classList).toContain('moe-button--sm');
    expect(button.classList).not.toContain('moe-button--tone');
    expect(button.disabled).toBe(false);
  });

  it('projects icon, prefix, content, and suffix into their slots', () => {
    const hostFixture = TestBed.createComponent(ProjectionHost);
    hostFixture.detectChanges();
    const button: HTMLButtonElement =
      hostFixture.nativeElement.querySelector('button');

    expect(button.querySelector('.moe-button__prefix')?.textContent).toContain(
      'قبل',
    );
    expect(button.querySelector('.moe-button__content')?.textContent).toContain(
      'حفظ',
    );
    expect(button.querySelector('.moe-button__suffix')?.textContent).toContain(
      'بعد',
    );
  });

  it('reflects variant, tone, size, type, and ARIA inputs', () => {
    setInput('type', 'submit');
    setInput('variant', 'ghost');
    setInput('tone', 'danger');
    setInput('size', 'lg');
    setInput('ariaLabel', 'حذف السجل');
    setInput('ariaPressed', true);

    const button = nativeButton();
    expect(button.type).toBe('submit');
    expect(button.classList).toContain('moe-button--ghost');
    expect(button.classList).toContain('moe-button--tone');
    expect(button.classList).toContain('moe-button--tone-danger');
    expect(button.classList).toContain('moe-button--lg');
    expect(button.getAttribute('aria-label')).toBe('حذف السجل');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('supports every documented variant, tone, and size class', () => {
    const variants: readonly MoeButtonVariant[] = [
      'primary',
      'secondary',
      'tertiary',
      'outline',
      'ghost',
    ];
    const tones: readonly MoeButtonTone[] = [
      'default',
      'secondary',
      'tertiary',
      'danger',
      'success',
      'warning',
      'info',
    ];
    const sizes: readonly MoeButtonSize[] = ['sm', 'md', 'lg'];

    for (const variant of variants) {
      setInput('variant', variant);
      expect(nativeButton().classList).toContain(`moe-button--${variant}`);
    }

    for (const tone of tones) {
      setInput('tone', tone);
      expect(nativeButton().classList.contains('moe-button--tone')).toBe(
        tone !== 'default',
      );
      if (tone !== 'default') {
        expect(nativeButton().classList).toContain(`moe-button--tone-${tone}`);
      }
    }

    for (const size of sizes) {
      setInput('size', size);
      expect(nativeButton().classList).toContain(`moe-button--${size}`);
    }
  });




  it('disables the native control while loading and preserves its width', () => {
    setInput('loading', true);
    setInput('fullWidth', true);

    const button = nativeButton();

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.classList).toContain('is-loading');
    expect(button.querySelector('ng-icon')).not.toBeNull();
    expect(fixture.componentInstance.loading()).toBe(true);
    expect(fixture.componentInstance.fullWidth()).toBe(true);
    expect(fixture.nativeElement.classList).toContain('moe-button-host--full');
    expect(button.classList).toContain('moe-button--full');
  });

  it('applies disabled and icon-only behavior to the native control', () => {
    setInput('disabled', true);
    setInput('iconOnly', true);
    setInput('ariaLabel', 'إضافة');

    const button = nativeButton();

    expect(button.disabled).toBe(true);
    expect(fixture.componentInstance.disabled()).toBe(true);
    expect(fixture.componentInstance.iconOnly()).toBe(true);
    expect(button.classList).toContain('moe-button--icon-only');
    expect(button.getAttribute('aria-label')).toBe('إضافة');
  });
});
