import { MoeMoneyFormatPipe } from './money-format.pipe';

describe('MoeMoneyFormatPipe', () => {
  const pipe = new MoeMoneyFormatPipe();

  it.each([
    [1000, '1,000'],
    ['1000', '1,000'],
    ['1000 USD', '1,000 USD'],
    ['1000.00 SYP', '1,000.00 SYP'],
    ['6629369.00 SYP', '6,629,369.00 SYP'],
    ['1,000.00 USD', '1,000.00 USD'],
    [
      '999999999999999999999999.99 USD',
      '999,999,999,999,999,999,999,999.99 USD',
    ],
  ])(
    'formats %s as %s without changing precision or currency',
    (input, expected) => {
      expect(pipe.transform(input)).toBe(expected);
    },
  );

  it('leaves unexpected text unchanged and keeps missing values empty', () => {
    expect(pipe.transform('amount unavailable')).toBe('amount unavailable');
    expect(pipe.transform(null)).toBe('');
  });
});
