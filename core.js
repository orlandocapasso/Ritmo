(function (root) {
  function calcShiftDurationHours(startTime, endTime, is24h = false) {
    if (is24h) return 24;
    if (!startTime || !endTime) return 0;
    const [startHour, startMinute] = startTime.split(':').map(Number);
    const [endHour, endMinute] = endTime.split(':').map(Number);
    if ([startHour, startMinute, endHour, endMinute].some(Number.isNaN)) return 0;
    const start = startHour * 60 + startMinute;
    let end = endHour * 60 + endMinute;
    if (end < start) end += 1440;
    return Math.max(0, (end - start) / 60);
  }

  function isIncomeActiveInMonth(income, year, month) {
    if (!income?.date) return false;
    const [incomeYear, incomeMonth] = income.date.split('-').map(Number);
    const targetMonth = year * 12 + month;
    const startMonth = incomeYear * 12 + incomeMonth - 1;
    if (targetMonth < startMonth) return false;
    if (income.recurringMonthly) {
      if (income.validTo) {
        const [endYear, endMonth] = income.validTo.split('-').map(Number);
        if (targetMonth > endYear * 12 + endMonth - 1) return false;
      }
      return true;
    }
    return incomeYear === year && incomeMonth - 1 === month;
  }

  function getExpenseMonthlyEquivalent(expense) {
    if (!expense) return 0;
    const amount = Number(expense.amount) || 0;
    if (!expense.recurringMonthly) return amount;
    if (expense.frequency === 'yearly') return amount / 12;
    if (expense.frequency === 'quarterly') return amount / 3;
    if (expense.frequency === 'weekly') return (amount * 52) / 12;
    return amount;
  }

  function isExpenseActiveInMonth(expense, year, month, today = new Date()) {
    if (!expense?.date) return false;
    const [expenseYear, expenseMonth] = expense.date.split('-').map(Number);
    const targetMonth = year * 12 + month;
    const startMonth = expenseYear * 12 + expenseMonth - 1;
    if (!expense.recurringMonthly) {
      return expenseYear === year && expenseMonth - 1 === month && (!expense.status || expense.status === 'active');
    }
    if (targetMonth < startMonth) return false;
    const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const monthEndDate = new Date(year, month + 1, 0);
    const monthEnd = `${monthEndDate.getFullYear()}-${String(monthEndDate.getMonth() + 1).padStart(2, '0')}-${String(monthEndDate.getDate()).padStart(2, '0')}`;
    let status = expense.initialStatus || 'active';
    let changes = Array.isArray(expense.statusHistory)
      ? expense.statusHistory.slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      : [];
    if (!changes.length && expense.status && expense.status !== 'active') {
      const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      changes = [{ date: todayISO, status: expense.status }];
    }
    let activeFrom = expense.date;
    for (const change of changes) {
      if (!change.date || change.date > monthEnd) break;
      if (status === 'active' && activeFrom <= monthEnd && change.date >= monthStart) return true;
      status = change.status || status;
      activeFrom = change.date;
    }
    return status === 'active' && activeFrom <= monthEnd;
  }

  const helpers = { calcShiftDurationHours, isIncomeActiveInMonth, getExpenseMonthlyEquivalent, isExpenseActiveInMonth };
  if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
  root.RitmoCore = helpers;
})(typeof window !== 'undefined' ? window : globalThis);
