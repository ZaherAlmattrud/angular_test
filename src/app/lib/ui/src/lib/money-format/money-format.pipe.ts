import { Pipe, type PipeTransform } from '@angular/core';

/** Groups digits in API money values without rounding or converting currencies. */
@Pipe({
  name: 'moneyFormat',
  standalone: true,
  pure: true,
})
export class MoeMoneyFormatPipe implements PipeTransform {
  transform(value: number | string | null | undefined): string {
    if (value === null || value === undefined) return '';

    const text = String(value);
    const match =
      /^([+-]?)(\d+|\d{1,3}(?:,\d{3})+)(\.\d+)?(\s+[A-Za-z]{3})?$/.exec(text);
    if (!match) return text;

    const [, sign, integer, fraction = '', currency = ''] = match;
    const digits = integer.replace(/,/g, '');
    const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${sign}${grouped}${fraction}${currency}`;
  }
}
