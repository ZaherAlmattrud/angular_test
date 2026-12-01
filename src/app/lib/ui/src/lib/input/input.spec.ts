import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { beforeEach, describe, expect, it } from 'vitest';

import { MoeInput } from './input';

@Component({
  standalone: true,
  imports: [MoeInput, ReactiveFormsModule],
  template: `
    <moe-input
      [formControl]="control"
      [type]="type"
      [label]="label"
      [hint]="hint"
      [errorMessage]="errorMessage"
      [invalid]="invalid"
      [showPasswordToggle]="showPasswordToggle"
    />
  `,
})
class TestHost {
  readonly control = new FormControl('', {
    nonNullable: true,
  });

  type: 'text' | 'search' | 'password' = 'text';
  label: string | null = null;
  hint: string | null = null;
  errorMessage: string | null = null;

  invalid = false;
  showPasswordToggle = false;
}

describe('MoeInput', () => {
  let fixture: ComponentFixture<MoeInput>;
  let component: MoeInput;

  const nativeInput = (): HTMLInputElement =>
    fixture.nativeElement.querySelector('input');

  const label = (): HTMLLabelElement | null =>
    fixture.nativeElement.querySelector('label');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoeInput],
    }).compileComponents();

    fixture = TestBed.createComponent(MoeInput);
    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  describe('rendering', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should add data-moe-component="input" to the host', () => {
      expect(fixture.nativeElement.getAttribute('data-moe-component')).toBe(
        'input',
      );
    });

    it('should generate an id when no id is provided', () => {
      expect(nativeInput().id).toMatch(/^moe-input-\d+$/);
    });

    it('should use the provided custom id', () => {
      fixture.componentRef.setInput('id', 'email-input');

      fixture.detectChanges();

      expect(nativeInput().id).toBe('email-input');
    });
  });

  describe('state', () => {
    it('should disable the input when disabled is true', () => {
      fixture.componentRef.setInput('disabled', true);

      fixture.detectChanges();

      expect(nativeInput().disabled).toBe(true);
    });

    it('should add the disabled host class when disabled', () => {
      fixture.componentRef.setInput('disabled', true);

      fixture.detectChanges();

      expect(
        fixture.nativeElement.classList.contains('moe-input-host--disabled'),
      ).toBe(true);
    });

    it('should make the input readonly', () => {
      fixture.componentRef.setInput('readonly', true);

      fixture.detectChanges();

      expect(nativeInput().readOnly).toBe(true);
    });

    it('should make the input required', () => {
      fixture.componentRef.setInput('required', true);

      fixture.detectChanges();

      expect(nativeInput().required).toBe(true);
    });

    it('should reflect invalid state through aria-invalid', () => {
      fixture.componentRef.setInput('invalid', true);

      fixture.detectChanges();

      expect(nativeInput().getAttribute('aria-invalid')).toBe('true');
    });

    it('should support unformatted decimal number values', () => {
      fixture.componentRef.setInput('type', 'number');
      fixture.componentRef.setInput('inputMode', 'decimal');
      fixture.componentRef.setInput('min', 0);
      fixture.componentRef.setInput('step', 0.01);
      component.writeValue(100.03);

      fixture.detectChanges();

      expect(nativeInput().type).toBe('number');
      expect(nativeInput().inputMode).toBe('decimal');
      expect(nativeInput().min).toBe('0');
      expect(nativeInput().step).toBe('0.01');
      expect(nativeInput().value).toBe('100.03');
    });

    it('should format currency values while keeping an editable raw value', () => {
      let emittedValue = '';

      fixture.componentRef.setInput('type', 'currency');
      fixture.componentRef.setInput('currencyLocale', 'en-US');
      fixture.componentRef.setInput('currencyFractionDigits', 2);
      component.registerOnChange((value) => {
        emittedValue = value;
      });
      component.writeValue(100000.03);

      fixture.detectChanges();

      expect(nativeInput().type).toBe('text');
      expect(nativeInput().inputMode).toBe('decimal');
      expect(nativeInput().value).toBe('100,000.03');

      nativeInput().dispatchEvent(new FocusEvent('focus'));
      fixture.detectChanges();

      expect(nativeInput().value).toBe('100000.03');

      nativeInput().value = '250,000.5';
      nativeInput().dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(nativeInput().value).toBe('250000.5');
      expect(emittedValue).toBe('250000.5');

      nativeInput().dispatchEvent(new FocusEvent('blur'));
      fixture.detectChanges();

      expect(nativeInput().value).toBe('250,000.50');
    });
  });

  describe('password', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('type', 'password');
      fixture.componentRef.setInput('showPasswordToggle', true);

      fixture.detectChanges();
    });

    it('should use password type by default', () => {
      expect(nativeInput().type).toBe('password');
    });

    it('should reveal the password when the toggle button is clicked', () => {
      const button: HTMLButtonElement = fixture.nativeElement.querySelector(
        'button[aria-label="Show password"]',
      );

      expect(button).toBeTruthy();

      button.click();
      fixture.detectChanges();

      expect(nativeInput().type).toBe('text');
    });

    it('should hide the password when the toggle is clicked again', () => {
      const showButton: HTMLButtonElement = fixture.nativeElement.querySelector(
        'button[aria-label="Show password"]',
      );

      showButton.click();
      fixture.detectChanges();

      expect(nativeInput().type).toBe('text');

      const hideButton: HTMLButtonElement = fixture.nativeElement.querySelector(
        'button[aria-label="Hide password"]',
      );

      expect(hideButton).toBeTruthy();

      hideButton.click();
      fixture.detectChanges();

      expect(nativeInput().type).toBe('password');
    });
  });

  describe('search', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('type', 'search');

      fixture.detectChanges();
    });

    it('should not show the clear button when empty', () => {
      const clearButton = fixture.nativeElement.querySelector(
        'button[aria-label="Clear input"]',
      );

      expect(clearButton).toBeNull();
    });

    it('should show the clear button when the input has a value', () => {
      component.writeValue('Angular');

      fixture.detectChanges();

      const clearButton = fixture.nativeElement.querySelector(
        'button[aria-label="Clear input"]',
      );

      expect(clearButton).toBeTruthy();
    });

    it('should clear the input when the clear button is clicked', () => {
      component.writeValue('Angular');

      fixture.detectChanges();

      const clearButton: HTMLButtonElement =
        fixture.nativeElement.querySelector('button[aria-label="Clear input"]');

      clearButton.click();
      fixture.detectChanges();

      expect(nativeInput().value).toBe('');
    });

    it('should not show clear action when readonly', () => {
      fixture.componentRef.setInput('readonly', true);

      component.writeValue('Angular');

      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector('button[aria-label="Clear input"]'),
      ).toBeNull();
    });
  });

  describe('accessibility', () => {
    it('should connect the label to the native input', () => {
      fixture.componentRef.setInput('label', 'Email');

      fixture.detectChanges();

      expect(label()).toBeTruthy();
      expect(label()?.htmlFor).toBe(nativeInput().id);
    });

    it('should expose aria-label', () => {
      fixture.componentRef.setInput('ariaLabel', 'Search customers');

      fixture.detectChanges();

      expect(nativeInput().getAttribute('aria-label')).toBe('Search customers');
    });

    it('should connect the hint using aria-describedby', () => {
      fixture.componentRef.setInput('hint', 'Enter your email');

      fixture.detectChanges();

      const input = nativeInput();
      const describedBy = input.getAttribute('aria-describedby');

      expect(describedBy).toBeTruthy();

      const hint = fixture.nativeElement.querySelector(`#${describedBy}`);

      expect(hint).toBeTruthy();
      expect(hint.textContent).toContain('Enter your email');
    });

    it('should connect the error using aria-describedby', () => {
      fixture.componentRef.setInput('invalid', true);
      fixture.componentRef.setInput('errorMessage', 'Email is required');

      fixture.detectChanges();

      const input = nativeInput();
      const describedBy = input.getAttribute('aria-describedby');

      expect(describedBy).toBeTruthy();

      const error = fixture.nativeElement.querySelector(`#${describedBy}`);

      expect(error).toBeTruthy();
      expect(error.textContent).toContain('Email is required');
    });

    it('should replace the hint with the error when invalid', () => {
      fixture.componentRef.setInput('hint', 'Enter your email');

      fixture.detectChanges();

      const input = nativeInput();

      const hintId = `${input.id}-hint`;
      const errorId = `${input.id}-error`;

      let hint: HTMLElement | null = fixture.nativeElement.querySelector(
        `#${hintId}`,
      );

      expect(input.getAttribute('aria-describedby')).toBe(hintId);

      expect(hint).not.toBeNull();

      expect(hint?.textContent).toContain('Enter your email');

      fixture.componentRef.setInput('invalid', true);

      fixture.componentRef.setInput('errorMessage', 'Email is invalid');

      fixture.detectChanges();

      hint = fixture.nativeElement.querySelector(`#${hintId}`);

      const error: HTMLElement | null = fixture.nativeElement.querySelector(
        `#${errorId}`,
      );

      expect(input.getAttribute('aria-describedby')).toBe(errorId);

      expect(hint).toBeNull();

      expect(error).not.toBeNull();

      expect(error?.textContent).toContain('Email is invalid');

      expect(error?.classList).toContain('moe-input__message--error');
    });

    it('should keep the hint when invalid but no error message exists', () => {
      fixture.componentRef.setInput('hint', 'Enter your email');

      fixture.componentRef.setInput('invalid', true);

      fixture.detectChanges();

      const input = nativeInput();
      const hintId = `${input.id}-hint`;

      const hint: HTMLElement | null = fixture.nativeElement.querySelector(
        `#${hintId}`,
      );

      expect(hint).not.toBeNull();

      expect(input.getAttribute('aria-describedby')).toBe(hintId);

      expect(hint?.textContent).toContain('Enter your email');
    });

    it('should include externally provided describedBy id', () => {
      fixture.componentRef.setInput('describedBy', 'external-description');

      fixture.detectChanges();

      expect(nativeInput().getAttribute('aria-describedby')).toContain(
        'external-description',
      );
    });
  });
});

describe('MoeInput ControlValueAccessor', () => {
  let fixture: ComponentFixture<TestHost>;
  let host: TestHost;

  const nativeInput = (): HTMLInputElement =>
    fixture.nativeElement.querySelector('input');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHost],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHost);
    host = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();
  });

  describe('FormControl → input', () => {
    it('should render the initial FormControl value', async () => {
      host.control.setValue('Initial value');

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().value).toBe('Initial value');
    });

    it('should update the native input when FormControl changes', async () => {
      host.control.setValue('Changed externally');

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().value).toBe('Changed externally');
    });
  });

  describe('input → FormControl', () => {
    it('should update the FormControl when user types', () => {
      const input = nativeInput();

      input.value = 'Hello Angular';
      input.dispatchEvent(
        new Event('input', {
          bubbles: true,
        }),
      );

      expect(host.control.value).toBe('Hello Angular');
    });
  });

  describe('touched', () => {
    it('should mark the FormControl as touched on blur', () => {
      expect(host.control.touched).toBe(false);

      nativeInput().dispatchEvent(
        new Event('blur', {
          bubbles: true,
        }),
      );

      expect(host.control.touched).toBe(true);
    });
  });

  describe('disabled', () => {
    it('should disable the native input when FormControl is disabled', async () => {
      host.control.disable();

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().disabled).toBe(true);
    });

    it('should enable the native input when FormControl is enabled', async () => {
      host.control.disable();

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().disabled).toBe(true);

      host.control.enable();

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().disabled).toBe(false);
    });
  });

  describe('search integration', () => {
    it('should clear the FormControl when clear is clicked', async () => {
      host.type = 'search';
      host.control.setValue('Angular');

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().value).toBe('Angular');

      const clearButton: HTMLButtonElement =
        fixture.nativeElement.querySelector('button[aria-label="Clear input"]');

      expect(clearButton).toBeTruthy();

      clearButton.click();

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().value).toBe('');
      expect(host.control.value).toBe('');
    });

    it('should mark the control touched when cleared', async () => {
      host.type = 'search';
      host.control.setValue('Angular');

      fixture.detectChanges();
      await fixture.whenStable();

      expect(host.control.touched).toBe(false);

      const clearButton: HTMLButtonElement =
        fixture.nativeElement.querySelector('button[aria-label="Clear input"]');

      clearButton.click();

      fixture.detectChanges();

      expect(host.control.touched).toBe(true);
    });
  });

  describe('password integration', () => {
    it('should reveal and hide a password without changing its value', async () => {
      host.type = 'password';
      host.showPasswordToggle = true;
      host.control.setValue('secret123');

      fixture.detectChanges();
      await fixture.whenStable();

      expect(nativeInput().type).toBe('password');
      expect(nativeInput().value).toBe('secret123');

      let toggle: HTMLButtonElement = fixture.nativeElement.querySelector(
        'button[aria-label="Show password"]',
      );

      toggle.click();
      fixture.detectChanges();

      expect(nativeInput().type).toBe('text');
      expect(nativeInput().value).toBe('secret123');
      expect(host.control.value).toBe('secret123');

      toggle = fixture.nativeElement.querySelector(
        'button[aria-label="Hide password"]',
      );

      toggle.click();
      fixture.detectChanges();

      expect(nativeInput().type).toBe('password');
      expect(nativeInput().value).toBe('secret123');
      expect(host.control.value).toBe('secret123');
    });
  });
});
