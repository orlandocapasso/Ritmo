const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseTimeRangeFromText,
  calcShiftDurationHours,
  isIncomeActiveInMonth,
  getExpenseMonthlyEquivalent,
  isExpenseActiveInMonth,
} = require('./core.js');

test('shift duration handles ordinary, overnight, invalid, and 24-hour shifts', () => {
  assert.equal(calcShiftDurationHours('08:00', '14:30'), 6.5);
  assert.equal(calcShiftDurationHours('22:00', '06:00'), 8);
  assert.equal(calcShiftDurationHours('08:00', '08:00', true), 24);
  assert.equal(calcShiftDurationHours('', '08:00'), 0);
});

test('time parser distinguishes PDF date cells from shift ranges', () => {
  assert.deepEqual(parseTimeRangeFromText('12/11/2026'), { start: '', end: '', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('12/11', { referenceDate: '2026-11-12' }), { start: '', end: '', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('06/12'), { start: '06:00', end: '12:00', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('18/24'), { start: '18:00', end: '00:00', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('1218', { referenceDate: '2026-12-05', allowCompact: true }), { start: '12:00', end: '18:00', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('1824', { referenceDate: '2026-12-05', allowCompact: true }), { start: '18:00', end: '00:00', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('2206', { referenceDate: '2026-12-05', allowCompact: true }), { start: '22:00', end: '06:00', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('2026', { referenceDate: '2026-12-05', allowCompact: true }), { start: '', end: '', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('2024', { referenceDate: '2024-12-05', allowCompact: true }), { start: '', end: '', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('1218'), { start: '', end: '', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('08:00-14:30'), { start: '08:00', end: '14:30', is24h: false });
  assert.deepEqual(parseTimeRangeFromText('Guardia 24h'), { start: '08:00', end: '08:00', is24h: true });
  assert.equal(calcShiftDurationHours('08:00', '08:00', true), 24);
});

test('recurring income respects start and end months', () => {
  const income = { date: '2026-03-15', recurringMonthly: true, validTo: '2026-05-01' };
  assert.equal(isIncomeActiveInMonth(income, 2026, 1), false);
  assert.equal(isIncomeActiveInMonth(income, 2026, 2), true);
  assert.equal(isIncomeActiveInMonth(income, 2026, 4), true);
  assert.equal(isIncomeActiveInMonth(income, 2026, 5), false);
});

test('recurring expense amounts normalize to monthly values', () => {
  assert.equal(getExpenseMonthlyEquivalent({ amount: 120, recurringMonthly: true, frequency: 'yearly' }), 10);
  assert.equal(getExpenseMonthlyEquivalent({ amount: 90, recurringMonthly: true, frequency: 'quarterly' }), 30);
  assert.equal(getExpenseMonthlyEquivalent({ amount: 10, recurringMonthly: true, frequency: 'weekly' }), 10 * 52 / 12);
  assert.equal(getExpenseMonthlyEquivalent({ amount: 12, recurringMonthly: false, frequency: 'yearly' }), 12);
});

test('recurring expense uses its status in the month being evaluated', () => {
  const today = new Date(2026, 4, 12);
  const expense = {
    date: '2026-01-10',
    recurringMonthly: true,
    initialStatus: 'active',
    statusHistory: [{ date: '2026-05-12', status: 'cancelled' }],
  };
  assert.equal(isExpenseActiveInMonth(expense, 2026, 3, today), true);
  assert.equal(isExpenseActiveInMonth(expense, 2026, 4, today), true);
  assert.equal(isExpenseActiveInMonth(expense, 2026, 5, today), false);
});
