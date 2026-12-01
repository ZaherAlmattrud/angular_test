import { FormControl } from '@angular/forms';
import { AppValidators } from './app-validators';
import { VALIDATION_MESSAGES } from './validation-messages';

describe('calendarDateOrder', () => {
  it.each(['2024-02-29', '2099-01-01'])(
    'accepts equal/past/future dates: %s',
    (date) => {
      const control = new FormControl(
        date,
        AppValidators.calendarDateOrder(() => date),
      );
      expect(control.valid).toBe(true);
      control.setValue('2100-01-01');
      expect(control.valid).toBe(true);
    },
  );
  it('rejects reversed order and revalidates when the earlier date changes', () => {
    let earlier = '2025-01-02';
    const control = new FormControl(
      '2025-01-01',
      AppValidators.calendarDateOrder(() => earlier, 'التعيين'),
    );
    expect(control.errors).toEqual({
      calendarDateOrder: { earlierLabel: 'التعيين' },
    });
    earlier = '2025-01-01';
    control.updateValueAndValidity();
    expect(control.valid).toBe(true);
  });
  it.each([
    '2025-02-29',
    '2024-04-31',
    'not-a-date',
    '2024-01-01T00:00:00Z',
    '2024-13-01',
  ])('rejects invalid calendar date %s', (value) => {
    expect(
      new FormControl(value, AppValidators.calendarDateOrder()).errors,
    ).toEqual({ calendarDateInvalid: true });
  });
  it.each([null, ''])('leaves empty values to required validation', (value) => {
    expect(
      new FormControl(value, AppValidators.calendarDateOrder()).valid,
    ).toBe(true);
  });
  it('ignores an absent/invalid earlier date and registers its error messages', () => {
    expect(
      new FormControl(
        '2024-01-01',
        AppValidators.calendarDateOrder(() => 'invalid'),
      ).valid,
    ).toBe(true);
    expect(VALIDATION_MESSAGES['calendarDateInvalid']).toBeTruthy();
    expect(VALIDATION_MESSAGES['calendarDateOrder']).toBeTypeOf('function');
  });
});

describe('digitCountBetween', () => {
  it('counts digits without treating the decimal separator as a digit', () => {
    const control = new FormControl('', AppValidators.digitCountBetween(3, 6));

    control.setValue('12');
    expect(control.hasError('digitCountBetween')).toBe(true);

    control.setValue('123.45');
    expect(control.valid).toBe(true);

    control.setValue('123456.7');
    expect(control.hasError('digitCountBetween')).toBe(true);
  });
});
