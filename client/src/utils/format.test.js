import { describe, expect, it } from 'vitest';
import { isDue, statusLabel, toDateInput } from './format';

describe('format helpers', () => {
  it('converts ISO dates for date inputs', () => {
    expect(toDateInput('2027-01-10T00:00:00.000Z')).toBe('2027-01-10');
    expect(toDateInput(null)).toBe('');
  });

  it('treats past and current dates as due', () => {
    expect(isDue('2000-01-01T00:00:00.000Z')).toBe(true);
    expect(isDue('2999-01-01T00:00:00.000Z')).toBe(false);
    expect(isDue(null)).toBe(false);
  });

  it('labels statuses', () => {
    expect(statusLabel('interviewing')).toBe('Interviewing');
  });
});
