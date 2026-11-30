const test = require('node:test');
const assert = require('node:assert/strict');
const {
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
