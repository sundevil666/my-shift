import { describe, expect, it } from 'vitest';
import { journeyTimes, googleStopUrl, stopSearch } from './journey';

describe('journey timing', () => {
  it('subtracts walking time and a buffer from the scheduled bus', () => {
    const result = journeyTimes(new Date(2026, 9, 19), '06:00', '05:03', 12, 5);
    expect(result.leave.getHours()).toBe(4);
    expect(result.leave.getMinutes()).toBe(46);
  });
  it('uses the previous day for departures before a midnight shift', () => {
    const result = journeyTimes(new Date(2026, 9, 19), '00:30', '23:40', 45, 5);
    expect(result.bus.getDate()).toBe(18);
    expect(result.leave.getDate()).toBe(18);
    expect(result.leave.getHours()).toBe(22);
    expect(result.leave.getMinutes()).toBe(50);
  });
  it('adds Nitra context only to local line 1 stop searches', () => {
    expect(stopSearch('Edisonova', 'Linka č. 1/A - Nitra - JLR')).toBe(
      'Edisonova, Nitra, Slovakia',
    );
    expect(stopSearch('Komárno, AS', 'Linka č. 10 - Komárno - JLR')).toBe('Komárno, AS, Slovakia');
    expect(googleStopUrl('Čermáň & Nitra')).toContain(encodeURIComponent('Čermáň & Nitra'));
  });
});
