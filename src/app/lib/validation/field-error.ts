import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  inject,
} from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ValidationErrorMessageService } from '../validation/validation-error-message.service';

@Component({
  selector: 'moe-field-error',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    @if (message; as errorMessage) {
      <p
        class="mt-1.5 mb-0 text-xs leading-5 text-danger-text"
        aria-live="polite"
        role="alert"
      >
        {{ errorMessage }}
      </p>
    }
  `,
})
export class FieldErrorComponent implements OnDestroy {
  /** The form control whose validation error should be displayed. */
  @Input()
  set control(control: AbstractControl | null) {
    this.controlEvents?.unsubscribe();
    this.currentControl = control;
    this.controlEvents =
      control?.events.subscribe(() => {
        this.cdr.markForCheck();
      }) ?? null;
    this.cdr.markForCheck();
  }

  get control(): AbstractControl | null {
    return this.currentControl;
  }

  /** Pass true after submit to show errors for untouched invalid fields. */
  @Input() submitted = false;

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly errorMessage = inject(ValidationErrorMessageService);
  private currentControl: AbstractControl | null = null;
  private controlEvents: Subscription | null = null;

  get message(): string | null {
    return this.errorMessage.getMessage(this.control, this.submitted);
  }

  ngOnDestroy(): void {
    this.controlEvents?.unsubscribe();
  }
}
