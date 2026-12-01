import {
  booleanAttribute,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  forwardRef,
  inject,
  Input,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { tablerEye, tablerEyeOff, tablerX } from '@ng-icons/tabler-icons';

export type MoeInputSize = 'sm' | 'md' | 'lg';

export type MoeInputType =
  | 'text'
  | 'email'
  | 'password'
  | 'search'
  | 'number'
  | 'currency'
  | 'tel'
  | 'url';

export type MoeInputMode =
  | 'none'
  | 'text'
  | 'decimal'
  | 'numeric'
  | 'tel'
  | 'search'
  | 'email'
  | 'url';

export type MoeInputDirection = 'ltr' | 'rtl' | 'auto';

let nextInputId = 0;

function nullableNumberAttribute(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fractionDigitsAttribute(value: unknown): number {
  const parsed = Number(value);

  return Number.isFinite(parsed)
    ? Math.min(20, Math.max(0, Math.floor(parsed)))
    : 2;
}

@Component({
  selector: 'moe-input',
  standalone: true,
  imports: [NgIcon],
  providers: [
    provideIcons({ tablerEye, tablerEyeOff, tablerX }),
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => MoeInput),
      multi: true,
    },
  ],
  host: {
    'data-moe-component': 'input',
    '[class.moe-input-host--disabled]': 'isDisabled',
  },
  templateUrl: './input.html',
  styleUrl: './input.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
/** Token-driven text field with form-control, validation, and addon support. */
export class MoeInput implements ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() id: string | null = null;
  @Input() label: string | null = null;
  @Input() hint: string | null = null;
  @Input() errorMessage: string | null = null;

  @Input() type: MoeInputType = 'text';
  @Input() size: MoeInputSize = 'md';

  @Input() name: string | null = null;
  @Input() inputMode: MoeInputMode | null = null;
  /** Sets only the native input's direction; the component label keeps inherited direction. */
  @Input() inputDirection: MoeInputDirection | null = 'auto';
  @Input() autocomplete: string | null = null;
  @Input() placeholder: string | null = null;
  @Input() pattern: string | null = null;
  @Input() title: string | null = null;
  @Input() currencyLocale = 'en-US';

  @Input({ transform: fractionDigitsAttribute })
  currencyFractionDigits = 2;

  @Input() ariaLabel: string | null = null;
  @Input() describedBy: string | null = null;

  @Input() clearLabel = 'Clear input';
  @Input() showPasswordLabel = 'Show password';
  @Input() hidePasswordLabel = 'Hide password';

  @Input({ transform: booleanAttribute }) invalid = false;
  @Input({ transform: booleanAttribute }) disabled = false;
  @Input({ transform: booleanAttribute }) readonly = false;
  @Input({ transform: booleanAttribute }) required = false;
  @Input({ transform: booleanAttribute }) showPasswordToggle = false;

  @Input({ transform: nullableNumberAttribute }) minLength: number | null =
    null;
  @Input({ transform: nullableNumberAttribute }) maxLength: number | null =
    null;

  @Input() min: number | string | null = null;
  @Input() max: number | string | null = null;
  @Input() step: number | string | null = null;

  protected readonly generatedId = `moe-input-${++nextInputId}`;
  protected value = '';
  protected passwordVisible = false;
  protected currencyEditing = false;

  private formControlDisabled = false;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  protected get inputId(): string {
    return this.id ?? this.generatedId;
  }

  protected get hintId(): string {
    return `${this.inputId}-hint`;
  }

  protected get errorId(): string {
    return `${this.inputId}-error`;
  }

  protected get ariaDescribedBy(): string | null {
    const internalMessageId =
      this.invalid && this.errorMessage
        ? this.errorId
        : this.hint
          ? this.hintId
          : null;

    const ids = [this.describedBy, internalMessageId].filter(
      (id): id is string => Boolean(id),
    );

    return ids.length > 0 ? ids.join(' ') : null;
  }
  protected get isDisabled(): boolean {
    return this.disabled || this.formControlDisabled;
  }

  protected get resolvedType(): Exclude<MoeInputType, 'currency'> | 'text' {
    if (this.type === 'currency') {
      return 'text';
    }

    return this.type === 'password' &&
      this.showPasswordToggle &&
      this.passwordVisible
      ? 'text'
      : this.type;
  }

  protected get resolvedInputMode(): MoeInputMode | null {
    return this.type === 'currency'
      ? (this.inputMode ?? 'decimal')
      : this.inputMode;
  }

  protected get displayValue(): string {
    if (this.type !== 'currency' || this.currencyEditing) {
      return this.value;
    }

    const numericValue = Number(this.value);

    if (this.value.trim() === '' || !Number.isFinite(numericValue)) {
      return this.value;
    }

    return this.currencyNumberFormat({
      useGrouping: true,
      minimumFractionDigits: this.currencyFractionDigits,
      maximumFractionDigits: this.currencyFractionDigits,
    }).format(numericValue);
  }

  protected get passwordToggleLabel(): string {
    return this.passwordVisible
      ? this.hidePasswordLabel
      : this.showPasswordLabel;
  }

  protected get showClearAction(): boolean {
    return this.type === 'search' && this.value.length > 0 && !this.readonly;
  }

  writeValue(value: string | number | null | undefined): void {
    this.value = value === null || value === undefined ? '' : String(value);
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formControlDisabled = isDisabled;
    this.cdr.markForCheck();
  }

  protected handleInput(event: Event): void {
    this.acceptInputValue((event.target as HTMLInputElement).value);
  }

  /** Updates the form-control value after a host-level input filter sanitizes it. */
  acceptInputValue(inputValue: string): void {
    this.value = this.type === 'currency'
      ? this.normalizeCurrencyValue(inputValue)
      : inputValue;
    this.onChange(this.value);
    this.cdr.markForCheck();
  }

  protected handleFocus(): void {
    if (this.type !== 'currency') {
      return;
    }

    this.currencyEditing = true;
    this.cdr.markForCheck();
  }

  protected handleBlur(): void {
    this.currencyEditing = false;
    this.onTouched();
    this.cdr.markForCheck();
  }

  protected togglePasswordVisibility(): void {
    if (this.isDisabled) return;

    this.passwordVisible = !this.passwordVisible;
    this.cdr.markForCheck();
  }

  protected clearValue(): void {
    if (this.isDisabled || this.readonly || this.value.length === 0) return;

    this.value = '';
    this.onChange('');
    this.onTouched();
    this.cdr.markForCheck();
  }

  private normalizeCurrencyValue(inputValue: string): string {
    const parts = this.currencyNumberFormat().formatToParts(1234.5);
    const group = parts.find((part) => part.type === 'group')?.value ?? ',';
    const decimal = parts.find((part) => part.type === 'decimal')?.value ?? '.';

    let normalized = inputValue.split(group).join('');

    if (decimal !== '.') {
      normalized = normalized.split(decimal).join('.');
    }

    const negative = normalized.trimStart().startsWith('-');
    normalized = normalized.replace(/[^0-9.]/g, '');

    const [integer = '', ...fractionParts] = normalized.split('.');
    const fraction = fractionParts.join('');
    const hasDecimal = normalized.includes('.');

    return `${negative ? '-' : ''}${integer}${hasDecimal ? `.${fraction}` : ''}`;
  }

  private currencyNumberFormat(
    options: Intl.NumberFormatOptions = {},
  ): Intl.NumberFormat {
    try {
      return new Intl.NumberFormat(this.currencyLocale, options);
    } catch {
      return new Intl.NumberFormat('en-US', options);
    }
  }
}
