import {
  booleanAttribute,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  forwardRef,
  HostListener,
  inject,
  Input,
  ViewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export type MoeTextareaSize = 'sm' | 'md' | 'lg';
export type MoeTextareaResize = 'none' | 'vertical' | 'horizontal' | 'both';

let nextTextareaId = 0;

@Component({
  selector: 'moe-textarea',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => MoeTextarea),
      multi: true,
    },
  ],
  host: {
    'data-moe-component': 'textarea',
    '[class.moe-textarea-host--disabled]': 'isDisabled',
  },
  templateUrl: './textarea.html',
  styleUrl: './textarea.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
/** Token-driven multiline text field with validation and form-control support. */
export class MoeTextarea implements ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('textarea') private textarea?: ElementRef<HTMLTextAreaElement>;

  @Input() id: string | null = null;
  @Input() name: string | null = null;
  @Input() label: string | null = null;
  @Input() hint: string | null = null;
  @Input() errorMessage: string | null = null;
  @Input() placeholder: string | null = null;
  @Input() ariaLabel: string | null = null;
  @Input() describedBy: string | null = null;
  @Input() size: MoeTextareaSize = 'md';
  @Input() resize: MoeTextareaResize = 'vertical';
  @Input() rows = 4;
  @Input() maxLength: number | null = null;

  @Input({ transform: booleanAttribute }) invalid = false;
  @Input({ transform: booleanAttribute }) disabled = false;
  @Input({ transform: booleanAttribute }) readonly = false;
  @Input({ transform: booleanAttribute }) required = false;

  protected readonly generatedId = `moe-textarea-${++nextTextareaId}`;
  protected value = '';

  private formControlDisabled = false;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  protected get textareaId(): string {
    return this.id ?? this.generatedId;
  }

  protected get hintId(): string {
    return `${this.textareaId}-hint`;
  }

  protected get errorId(): string {
    return `${this.textareaId}-error`;
  }

  protected get characterCountId(): string {
    return `${this.textareaId}-character-count`;
  }

  protected get showCharacterCount(): boolean {
    return this.maxLength !== null && this.maxLength >= 0;
  }

  protected get ariaDescribedBy(): string | null {
    const messageId =
      this.invalid && this.errorMessage
        ? this.errorId
        : this.hint
          ? this.hintId
          : null;
    const ids = [
      this.describedBy,
      messageId,
      this.showCharacterCount ? this.characterCountId : null,
    ].filter((id): id is string => Boolean(id));
    return ids.length ? ids.join(' ') : null;
  }

  protected get isDisabled(): boolean {
    return this.disabled || this.formControlDisabled;
  }

  writeValue(value: string | null | undefined): void {
    this.value = value ?? '';
    this.cdr.markForCheck();
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => this.resizeToContent());
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formControlDisabled = disabled;
    this.cdr.markForCheck();
  }

  protected handleInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.value = textarea.value;
    this.onChange(this.value);
    this.resizeToContent(textarea);
  }

  protected handleBlur(): void {
    this.onTouched();
  }

  @HostListener('window:resize')
  protected handleWindowResize(): void {
    this.resizeToContent();
  }

  private resizeToContent(textarea = this.textarea?.nativeElement): void {
    if (!textarea || typeof window === 'undefined') return;

    textarea.style.height = 'auto';
    const maxHeight = Number.parseFloat(getComputedStyle(textarea).maxHeight);
    const nextHeight = Math.min(textarea.scrollHeight, maxHeight || 288);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY =
      textarea.scrollHeight > nextHeight ? 'auto' : 'hidden';
  }
}
