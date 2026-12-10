import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateOf, timeOf, dayStart, hhmm, secOf, stamp, addDays } from './time.ts';
import { digits } from './db.ts';

test('Almaty UTC+5: полночь по Алматы — это 19:00 UTC предыдущего дня', () => {
  const ts = Date.parse('2026-12-10T19:00:00Z') / 1000;
  assert.equal(dateOf(ts), '2026-12-11');
  assert.equal(timeOf(ts), '00:00');
  assert.equal(dayStart('2026-12-11'), ts);
});
test('секунды от начала суток ↔ HH:MM', () => {
  assert.equal(hhmm(30600), '08:30');
  assert.equal(secOf('13:55'), 50100);
});
test('stamp в формате MyDoc без смещения', () => assert.equal(stamp(Date.parse('2026-10-16T07:34:56Z') / 1000), '2026-10-16 12:34:56'));
test('addDays через границу месяца', () => assert.equal(addDays('2026-12-31', 1), '2027-01-01'));
test('нормализация телефона', () => {
  assert.equal(digits('+7 777 123 45 67'), '77771234567');
  assert.equal(digits('8 (777) 123-45-67'), '77771234567');
});
