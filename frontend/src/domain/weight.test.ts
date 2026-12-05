import { describe, expect, it } from 'vitest';
import { formatKg, parseKg, recoveryProteinG, weightOn } from './weight.ts';

describe('recoveryProteinG', () => {
  it('is 0.3 g/kg rounded to 5 g, at least 20 g, null without weight', () => {
    expect(recoveryProteinG(77)).toBe(25);
    expect(recoveryProteinG(100)).toBe(30);
    expect(recoveryProteinG(50)).toBe(20);
    expect(recoveryProteinG(null)).toBeNull();
  });
});

describe('parseKg', () => {
  it('reads comma and dot with one decimal', () => {
    expect(parseKg('79,4')).toBe(79.4);
    expect(parseKg('79.4')).toBe(79.4);
    expect(parseKg(' 80 ')).toBe(80);
  });

  it('rejects empty, out of range and finer values', () => {
    for (const text of ['', '29,9', '250,1', '79,45', 'abc', '7', '1000']) {
      expect(parseKg(text)).toBeNull();
    }
  });
});

describe('formatKg', () => {
  it('shows a decimal only when needed', () => {
    expect(formatKg(77)).toBe('77');
    expect(formatKg(77.4)).toBe('77,4');
  });
});

describe('weightOn (D-217)', () => {
  const weighings = [
    { date: '2026-10-19', kg: 80 },
    { date: '2026-11-20', kg: 78.5 },
  ];

  it('uses the last weighing up to the day', () => {
    expect(weightOn('2026-11-01', weighings)).toBe(80);
    expect(weightOn('2026-11-20', weighings)).toBe(78.5);
    expect(weightOn('2026-12-05', weighings)).toBe(78.5);
  });

  it('uses the earliest before the first weighing and null without any', () => {
    expect(weightOn('2026-10-01', weighings)).toBe(80);
    expect(weightOn('2026-10-01', [])).toBeNull();
  });
});
