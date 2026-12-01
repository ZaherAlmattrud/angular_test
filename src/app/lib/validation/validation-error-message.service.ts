import { Injectable } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import {
  DEFAULT_VALIDATION_MESSAGE,
  VALIDATION_MESSAGES,
  EN_VALIDATION_MESSAGES,
} from './validation-messages';

@Injectable({ providedIn: 'root' })
export class ValidationErrorMessageService {
  /**
   * Returns a user-friendly validation error message for an Angular form control.
   *
   * This method reads `control.errors`, finds the first validation error,
   * and converts that error into a readable message using `VALIDATION_MESSAGES`.
   *
   * It returns `null` when:
   * - the control is `null`
   * - the control has no validation errors
   * - the user has not touched/changed the control and the form was not submitted
   *
   * @param control
   * The Angular form control to check.
   *
   * Example:
   * ```ts
   * this.form.controls.email
   * ```
   *
   * The type is `AbstractControl | null` because Angular methods like
   * `form.get('email')` can return `null`.
   *
   * @param submitted
   * Optional flag that tells the service whether the user already tried to submit
   * the form or step.
   *
   * Default value is `false`.
   *
   * When `submitted` is `true`, the method can return an error message even if
   * the user has not touched or changed the field.
   *
   * @param locale Message language. Defaults to Arabic for existing forms.
   *
   * Example:
   * ```ts
   * getMessage(emailControl, true)
   * ```
   *
   * @returns
   * A validation error message as a string, or `null` if no message should be shown.
   *
   * Example return values:
   * ```ts
   * 'This field is required.'
   * 'Please enter a valid email address.'
   * null
   * ```
   */
  getMessage(
    control: AbstractControl | null,
    submitted = false,
    locale: 'ar' | 'en' = 'ar',
  ): string | null {
    /**
     * Do not show an error message when:
     *
     * 1. The control does not exist.
     * 2. The control has no errors.
     * 3. The user has not interacted with the field and has not submitted the form.
     *
     * `control?.errors` uses optional chaining.
     * It safely checks `errors` only if `control` is not null.
     */
    if (
      !control?.errors ||
      (!control.touched && !control.dirty && !submitted)
    ) {
      return null;
    }

    /**
     * Angular stores validation errors as an object.
     *
     * Example:
     * ```ts
     * {
     *   required: true,
     *   minlength: {
     *     requiredLength: 8,
     *     actualLength: 3
     *   }
     * }
     * ```
     *
     * `Object.keys(control.errors)` returns the error names:
     *
     * ```ts
     * ['required', 'minlength']
     * ```
     *
     * `[0]` means we only take the first error.
     * This keeps the UI simple by showing one message at a time.
     */
    const firstErrorKey = Object.keys(control.errors)[0];

    /**
     * Look for a matching message in `VALIDATION_MESSAGES`.
     *
     * Example:
     * ```ts
     * VALIDATION_MESSAGES['required']
     * ```
     *
     * If no message exists for this error key, use `DEFAULT_VALIDATION_MESSAGE`.
     *
     * `??` means:
     * use the left value unless it is `null` or `undefined`.
     */
    const message =
      locale === 'en'
        ? (EN_VALIDATION_MESSAGES[firstErrorKey] ??
          'The entered value is invalid.')
        : (VALIDATION_MESSAGES[firstErrorKey] ?? DEFAULT_VALIDATION_MESSAGE);

    /**
     * Get the value/details of the first error.
     *
     * Example 1:
     * ```ts
     * control.errors = { required: true }
     * errorValue = true
     * ```
     *
     * Example 2:
     * ```ts
     * control.errors = {
     *   minlength: {
     *     requiredLength: 8,
     *     actualLength: 3
     *   }
     * }
     *
     * errorValue = {
     *   requiredLength: 8,
     *   actualLength: 3
     * }
     * ```
     */
    const errorValue = control.errors[firstErrorKey];

    /**
     * Some validation messages are simple strings.
     *
     * Example:
     * ```ts
     * required: 'This field is required.'
     * ```
     *
     * Some validation messages are functions because they need error details.
     *
     * Example:
     * ```ts
     * minlength: (error) => `Minimum length is ${error.requiredLength}.`
     * ```
     *
     * `typeof message === 'function'` checks if the message is a function.
     *
     * If it is a function, call it and pass:
     * - the specific error value
     * - all errors on the control
     *
     * Otherwise, return the message string directly.
     */
    return typeof message === 'function'
      ? message(errorValue, control.errors)
      : message;
  }
}
