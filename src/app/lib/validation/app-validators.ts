import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const DECIMAL_DIGIT_PATTERN = /\p{Decimal_Number}/u;
const ARABIC_NAME_PATTERN_SOURCE = String.raw`[\p{Script=Arabic}\p{Mark}]+(?: +[\p{Script=Arabic}\p{Mark}]+)*`;
const ARABIC_NAME_PATTERN = new RegExp(
  `^(?:${ARABIC_NAME_PATTERN_SOURCE})$`,
  'u',
);
const NON_STANDARD_WHITESPACE_PATTERN = /[^\S ]/u;
const COMPANY_NAME_CHARACTERS = String.raw`[\u0621-\u064Aa-zA-Z0-9\x20\x2E\x2D\x26\x2F\x28\x29]+`;
const COMPANY_NAME_REGEX = new RegExp(
  `^(?=.*[\\u0621-\\u064Aa-zA-Z0-9])(?:${COMPANY_NAME_CHARACTERS})$`,
);
const STRICT_EMAIL_LOCAL_PART = String.raw`[A-Za-z0-9_\x2D]+(?:\.[A-Za-z0-9_\x2D]+)*`;
const STRICT_EMAIL_DOMAIN_PART = String.raw`(?:[A-Za-z0-9](?:[A-Za-z0-9\x2D]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}`;
const STRICT_EMAIL_LOCAL_CHARACTERS_REGEX = /^[A-Za-z0-9._-]+$/;
const STRICT_EMAIL_LOCAL_REGEX = new RegExp(`^(?:${STRICT_EMAIL_LOCAL_PART})$`);
const STRICT_EMAIL_DOMAIN_REGEX = new RegExp(
  `^(?:${STRICT_EMAIL_DOMAIN_PART})$`,
);
const INTERNATIONAL_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
const LATIN_LETTERS_AND_DIGITS_REGEX = /^[A-Za-z0-9]+$/;
const FOUR_DIGIT_YEAR_REGEX = /^[0-9]{4}$/;
const WESTERN_DIGITS_REGEX = /^[0-9]+$/;

function isValidArabicName(rawValue: string): boolean {
  if (!rawValue.trim()) return true;
  if (
    DECIMAL_DIGIT_PATTERN.test(rawValue) ||
    NON_STANDARD_WHITESPACE_PATTERN.test(rawValue)
  ) {
    return false;
  }

  const value = rawValue.trim();
  if (!ARABIC_NAME_PATTERN.test(value)) return false;

  let hasArabicLetter = false;
  let canHaveArabicMark = false;

  for (const character of value) {
    if (character === ' ') {
      canHaveArabicMark = false;
      continue;
    }

    if (/\p{Letter}/u.test(character) && /\p{Script=Arabic}/u.test(character)) {
      hasArabicLetter = true;
      canHaveArabicMark = true;
      continue;
    }

    if (
      canHaveArabicMark &&
      /\p{Mark}/u.test(character) &&
      /\p{Script_Extensions=Arabic}/u.test(character)
    ) {
      continue;
    }

    return false;
  }

  return hasArabicLetter;
}

export const AppValidators = {
  /** ISO calendar date, optionally on/after another date. Empty values stay optional.
   * Callers revalidate the dependent control when the earlier value changes.
   */
  calendarDateOrder(
    earlier?: () => unknown,
    earlierLabel = 'التاريخ السابق',
  ): ValidatorFn {
    const parse = (value: unknown): Date | null =>
      typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? coerceDate(value)
        : null;
    return (control): ValidationErrors | null => {
      const value: unknown = control.value;
      if (value === null || value === undefined || value === '') return null;
      const date = parse(value);
      if (!date) return { calendarDateInvalid: true };
      const previous = parse(earlier?.());
      return previous && date < previous
        ? { calendarDateOrder: { earlierLabel } }
        : null;
    };
  },
  /** Validates a required date pair using calendar dates, without UTC conversion. */
  dateRange(
    startField: string,
    endField: string,
    minimumRemainingMonths = 0,
    referenceDate: () => Date = () => new Date(),
  ): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const startValue = control.get(startField)?.value;
      const endValue = control.get(endField)?.value;
      if (!startValue || !endValue) return { dateRangeIncomplete: true };
      const isIso = (value: unknown): value is string =>
        typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
      const start = isIso(startValue) ? coerceDate(startValue) : null;
      const end = isIso(endValue) ? coerceDate(endValue) : null;
      if (!start || !end) return { dateRangeInvalid: true };
      const errors: ValidationErrors = {};
      if (end <= start) errors['dateRangeOrder'] = true;
      const minimumDate = calendarDateAfterMonths(
        minimumRemainingMonths,
        referenceDate(),
      );
      if (endValue < minimumDate) {
        errors['dateMinimumRemainingMonths'] = {
          months: minimumRemainingMonths,
          minimumDate,
        };
      }
      return Object.keys(errors).length ? errors : null;
    };
  },
  // Reusable mobile number rule. Keep "required" separate so empty values are handled by Validators.required.
  syrianMobile(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value?.trim();

      if (!value) {
        return null;
      }

      return /^09\d{8}$/.test(value)
        ? null
        : { syrianMobile: { prefix: '09', length: 10 } };
    };
  },

  /**
   * Validates the transport format used for international phone numbers.
   * It intentionally follows the E.164 shape without attempting to validate
   * every country's complete numbering plan.
   */
  internationalPhone(): ValidatorFn {
    return (control: AbstractControl<unknown>): ValidationErrors | null => {
      const value = control.value;

      if (value === null || value === undefined || value === '') {
        return null;
      }

      return typeof value === 'string' &&
        INTERNATIONAL_PHONE_REGEX.test(value.trim())
        ? null
        : { internationalPhone: true };
    };
  },
  // Rejects values that contain spaces only, for example "     ".
  notBlank(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (value === null || value === undefined || value === '') {
        return null;
      }

      return String(value).trim().length > 0 ? null : { notBlank: true };
    };
  },

  // Allows Western 0-9 digits only. Rejects Arabic-Indic, extended Arabic-Indic, and other digit sets.
  noNonWesternDigits(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (!value) {
        return null;
      }

      const valueWithoutWesternDigits = String(value).replace(/[0-9]/g, '');

      return DECIMAL_DIGIT_PATTERN.test(valueWithoutWesternDigits)
        ? { nonWesternDigits: true }
        : null;
    };
  },

  digitsOnly(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (!value) {
        return null;
      }
      return WESTERN_DIGITS_REGEX.test(value) ? null : { digitsOnly: true };
    };
  },

  decimalNumber(): ValidatorFn {
    return (control: AbstractControl<unknown>): ValidationErrors | null => {
      const value = control.value;

      if (value === null || value === undefined || value === '') {
        return null;
      }

      if (typeof value === 'number') {
        return Number.isFinite(value) ? null : { decimalNumber: true };
      }

      if (typeof value !== 'string') {
        return { decimalNumber: true };
      }

      const normalized = value.trim();
      if (!normalized) {
        return null;
      }

      return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)
        ? null
        : { decimalNumber: true };
    };
  },

  maxDigits(max: number): ValidatorFn {
    return (control): ValidationErrors | null => {
      const digits = String(control.value ?? '').replace(/[^0-9]/g, '').length;
      return digits > max ? { maxDigits: { max } } : null;
    };
  },

  digitCountBetween(min: number, max: number): ValidatorFn {
    return (control): ValidationErrors | null => {
      const value = control.value;
      if (value === null || value === undefined || value === '') return null;

      const digits = String(value).replace(/[^0-9]/g, '').length;
      return digits >= min && digits <= max
        ? null
        : { digitCountBetween: { min, max, actual: digits } };
    };
  },

  mustBeTrue(errorKey = 'requiredTrue'): ValidatorFn {
    return (
      control: AbstractControl<boolean | null>,
    ): ValidationErrors | null => {
      return control.value === true ? null : { [errorKey]: true };
    };
  },
  strictEmail(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const rawValue = control.value;

      if (!rawValue) {
        return null;
      }

      if (/\s/.test(rawValue)) {
        return { emailNoSpaces: true };
      }

      if (rawValue.length > 254) {
        return { emailLength: true };
      }

      const parts = rawValue.split('@');

      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return { emailFormat: true };
      }

      const [localPart, domainPart] = parts;

      // Business rule: only letters, numbers, dot, underscore, and hyphen before @.
      if (!STRICT_EMAIL_LOCAL_CHARACTERS_REGEX.test(localPart)) {
        return { emailInvalidCharacters: true };
      }

      if (!STRICT_EMAIL_LOCAL_REGEX.test(localPart)) {
        return { emailFormat: true };
      }

      return STRICT_EMAIL_DOMAIN_REGEX.test(domainPart)
        ? null
        : { emailFormat: true };
    };
  },

  httpUrl(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value?.trim();

      if (!value) {
        return null;
      }

      try {
        const url = new URL(value);

        return (url.protocol === 'http:' || url.protocol === 'https:') &&
          url.hostname.length > 0
          ? null
          : { httpUrl: true };
      } catch {
        return { httpUrl: true };
      }
    };
  },

  year(maxYear?: number): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value?.trim();
      if (!value) return null;
      if (!FOUR_DIGIT_YEAR_REGEX.test(value)) return { yearFormat: true };

      const year = Number(value);
      return maxYear !== undefined && year > maxYear
        ? { yearInFuture: { maxYear } }
        : null;
    };
  },

  verificationCode(length: number): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value ?? '';

      if (!value) {
        return null;
      }

      return new RegExp(`^[A-Z0-9]{${length}}$`).test(value)
        ? null
        : { verificationCode: { requiredLength: length } };
    };
  },

  // Apply to new passwords only. Login must continue accepting credentials created under older policies.
  strongPassword(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (!value) {
        return null;
      }

      // Allowed characters: English letters (A-Z, a-z), digits, and selected special characters.
      // Requirements: at least one letter, one digit, and one allowed special character.
      const allowedChars = /^[A-Za-z0-9!@#$%^&*()_+\-=[\]{};:'"\\|,.<>/?`~]+$/;
      const hasLetter = /[A-Za-z]/.test(value);
      const hasDigit = /\d/.test(value);
      const hasAllowedSpecial = /[!@#$%^&*()_+\-=[\]{};:'"\\|,.<>/?`~]/.test(
        value,
      );

      const isStrong =
        hasLetter && hasDigit && hasAllowedSpecial && allowedChars.test(value);

      return isStrong ? null : { strongPassword: true };
    };
  },

  arabicFullName(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const rawValue = String(control.value ?? '');
      return isValidArabicName(rawValue) ? null : { arabicFullName: true };
    };
  },

  companyName(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const rawValue = String(control.value ?? '');
      if (!rawValue.trim()) return null;
      if (NON_STANDARD_WHITESPACE_PATTERN.test(rawValue)) {
        return { companyName: true };
      }

      const value = rawValue.trim();
      return COMPANY_NAME_REGEX.test(value) ? null : { companyName: true };
    };
  },

  letterDigitsOnly(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (!value) {
        return null;
      }
      return LATIN_LETTERS_AND_DIGITS_REGEX.test(value)
        ? null
        : { letterDigitsOnly: true };
    };
  },

  arabicName(): ValidatorFn {
    return (
      control: AbstractControl<string | null>,
    ): ValidationErrors | null => {
      const rawValue = String(control.value ?? '');
      return isValidArabicName(rawValue) ? null : { arabicName: true };
    };
  },

  // Protects the birth-date business rule independently from the datepicker UI bounds.
  dateOfBirth(minimumAgeYears: number, maximumAgeYears: number): ValidatorFn {
    return (
      control: AbstractControl<Date | string | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (!value) {
        return null;
      }

      const parsedValue = coerceDate(value);

      if (!parsedValue) {
        return { dateOfBirthInvalid: true };
      }

      const today = startOfLocalCalendarDay(new Date());
      const birthDate = startOfLocalCalendarDay(parsedValue);

      if (birthDate > today) {
        return { dateOfBirthInFuture: true };
      }

      const latestAllowedBirthDate = new Date(today);
      latestAllowedBirthDate.setFullYear(today.getFullYear() - minimumAgeYears);

      if (birthDate > latestAllowedBirthDate) {
        return { dateOfBirthMinimumAge: { minimumAgeYears } };
      }

      const oldestAllowedBirthDate = new Date(today);
      oldestAllowedBirthDate.setFullYear(today.getFullYear() - maximumAgeYears);

      return birthDate < oldestAllowedBirthDate
        ? { dateOfBirthMaximumAge: { maximumAgeYears } }
        : null;
    };
  },

  dateBeforeToday(
    errorKey = 'dateBeforeToday',
    invalidErrorKey = 'dateBeforeTodayInvalid',
  ): ValidatorFn {
    return (
      control: AbstractControl<Date | string | null>,
    ): ValidationErrors | null => {
      const date = coerceDate(control.value);

      if (!control.value) {
        return null;
      }

      if (!date) {
        return { [invalidErrorKey]: true };
      }

      const today = startOfLocalCalendarDay(new Date());
      const selectedDate = startOfLocalCalendarDay(date);

      return selectedDate < today ? null : { [errorKey]: true };
    };
  },

  coordinateRange(
    min: number,
    max: number,
    label: 'latitude' | 'longitude',
  ): ValidatorFn {
    return (
      control: AbstractControl<number | string | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (value === null || value === undefined || value === '') {
        return null;
      }

      const numericValue = typeof value === 'number' ? value : Number(value);

      if (
        !Number.isFinite(numericValue) ||
        numericValue < min ||
        numericValue > max
      ) {
        return { coordinateRange: { label, min, max } };
      }

      return null;
    };
  },

  minFilledItems(min: number, errorKey = 'minFilledItems'): ValidatorFn {
    return (
      control: AbstractControl<unknown[] | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (!Array.isArray(value)) {
        return null;
      }

      const actual = value.filter(
        (item) => String(item ?? '').trim().length > 0,
      ).length;

      return actual >= min ? null : { [errorKey]: { required: min, actual } };
    };
  },

  maxItems(max: number, errorKey = 'maxItems'): ValidatorFn {
    return (
      control: AbstractControl<unknown[] | null>,
    ): ValidationErrors | null => {
      const value = control.value;

      if (!Array.isArray(value)) {
        return null;
      }

      return value.length <= max
        ? null
        : { [errorKey]: { max, actual: value.length } };
    };
  },

  fileSize(maxBytes: number): ValidatorFn {
    return (control: AbstractControl<File | null>): ValidationErrors | null => {
      const file = control.value;

      if (!file) {
        return null;
      }

      return file.size <= maxBytes
        ? null
        : { attachmentFileSize: { maxBytes, actualBytes: file.size } };
    };
  },

  fileType(allowedMimeTypes: readonly string[]): ValidatorFn {
    const allowedTypes = new Set(
      allowedMimeTypes.map((mimeType) => mimeType.trim().toLowerCase()),
    );

    return (control: AbstractControl<File | null>): ValidationErrors | null => {
      const file = control.value;

      if (!file) {
        return null;
      }

      return allowedTypes.has(file.type.trim().toLowerCase())
        ? null
        : { attachmentFileType: { allowedMimeTypes } };
    };
  },
};

function startOfLocalCalendarDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

/** Adds calendar months, clamping to the target month's final day. */
export function calendarDateAfterMonths(
  months: number,
  reference: Date = new Date(),
): string {
  const target = new Date(
    reference.getFullYear(),
    reference.getMonth() + months,
    1,
  );
  const lastDay = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0,
  ).getDate();
  target.setDate(Math.min(reference.getDate(), lastDay));
  return `${String(target.getFullYear()).padStart(4, '0')}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`;
}

function coerceDate(value: Date | string | null): Date | null {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (isoDate) {
    const [, year, month, day] = isoDate;
    const numericYear = Number(year);
    const numericMonth = Number(month) - 1;
    const numericDay = Number(day);
    const date = new Date(numericYear, numericMonth, numericDay);

    return date.getFullYear() === numericYear &&
      date.getMonth() === numericMonth &&
      date.getDate() === numericDay
      ? date
      : null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}
