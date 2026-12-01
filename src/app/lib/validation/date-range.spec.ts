import '@angular/compiler';
import { FormControl, FormGroup } from '@angular/forms';
import { AppValidators, calendarDateAfterMonths } from './app-validators';

const today = () => new Date(2026, 9, 21, 12);
function range(issue: string | null, expiry: string | null) {
  return new FormGroup(
    { issue: new FormControl(issue), expiry: new FormControl(expiry) },
    {
      validators: [AppValidators.dateRange('issue', 'expiry', 6, today)],
    },
  );
}

describe('date range and remaining validity', () => {
  it('accepts exactly six calendar months from today', () => {
    expect(range('2026-01-01', '2027-04-21').valid).toBe(true);
    expect(
      range('2026-01-01', '2027-04-20').hasError('dateMinimumRemainingMonths'),
    ).toBe(true);
  });
  it('requires expiry to be strictly after issue independently of remaining validity', () => {
    expect(range('2027-05-01', '2027-05-01').hasError('dateRangeOrder')).toBe(
      true,
    );
    expect(range('2027-05-02', '2027-05-01').hasError('dateRangeOrder')).toBe(
      true,
    );
    expect(range('2027-05-01', '2027-05-02').valid).toBe(true);
  });
  it('rejects missing and impossible dates', () => {
    expect(range(null, null).hasError('dateRangeIncomplete')).toBe(true);
    expect(range('2026-01-01', null).hasError('dateRangeIncomplete')).toBe(
      true,
    );
    expect(range('2026-02-30', '2027-05-01').hasError('dateRangeInvalid')).toBe(
      true,
    );
  });
  it('clamps month-end dates and handles leap years without rolling into March', () => {
    expect(calendarDateAfterMonths(6, new Date(2026, 7, 31))).toBe(
      '2027-02-28',
    );
    expect(calendarDateAfterMonths(6, new Date(2023, 7, 31))).toBe(
      '2024-02-29',
    );
    expect(calendarDateAfterMonths(6, new Date(2026, 0, 31))).toBe(
      '2026-07-31',
    );
  });
});
