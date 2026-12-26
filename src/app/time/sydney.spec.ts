import { formatAgo, formatCountdown, formatTime, nightOf, parseInstant } from './sydney';

describe('Sydney time', () => {
  it('formats in Sydney time whatever the input offset', () => {
    expect(formatTime(Date.parse('2026-12-27T01:05:00Z'))).toBe('12:05 pm');
  });

  it('assumes Sydney summer time when the offset is missing', () => {
    expect(parseInstant('2026-12-27T12:00')).toBe(Date.parse('2026-12-27T12:00:00+11:00'));
    expect(parseInstant('2026-12-27T01:00:00Z')).toBe(Date.parse('2026-12-27T12:00:00+11:00'));
  });

  it('rejects things that are not date-times', () => {
    for (const bad of ['noonish', '2026-12-27', '2026-13-45T99:99', '', null, 5]) {
      expect(parseInstant(bad)).toBeNull();
    }
  });

  it('counts the small hours as the night before', () => {
    expect(nightOf(Date.parse('2026-12-28T04:59:00+11:00'))).toBe('2026-12-27');
    expect(nightOf(Date.parse('2026-12-28T05:00:00+11:00'))).toBe('2026-12-28');
  });

  it('formats countdowns, rounding up', () => {
    expect(formatCountdown(500)).toBe('0m 01s');
    expect(formatCountdown(249_000)).toBe('4m 09s');
    expect(formatCountdown(7_509_000)).toBe('2h 05m 09s');
    expect(formatCountdown(100_920_000)).toBe('1d 4h 02m');
    expect(formatCountdown(-5000)).toBe('0m 00s');
  });

  it('formats ages, treating a slightly fast server clock as now', () => {
    expect(formatAgo(10_000, 0)).toBe('just now');
    expect(formatAgo(0, 5 * 60_000)).toBe('5 min ago');
    expect(formatAgo(0, 3 * 3_600_000)).toBe('3 hr ago');
    expect(formatAgo(0, 24 * 3_600_000)).toBe('1 day ago');
  });
});
