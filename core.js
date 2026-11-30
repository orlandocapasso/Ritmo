(function (root) {
  function parseTimeRangeFromText(segment, { referenceDate = '', allowCompact = false } = {}) {
    const text = String(segment || '');
    const normalizeHour = hour => Number(hour) === 24 ? '00' : String(Number(hour)).padStart(2, '0');
    const toTime = (hour, minute = '00') => {
      const h = Number(hour), m = Number(minute);
      if (!Number.isInteger(h) || h < 0 || h > 24 || !Number.isInteger(m) || m < 0 || m > 59 || (h === 24 && m !== 0)) return '';
      return `${normalizeHour(h)}:${String(m).padStart(2, '0')}`;
    };
    const dateTokens = [...text.matchAll(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/g)];
    const isDateToken = match => dateTokens.some(token => {
      const overlaps = match.index >= token.index && match.index < token.index + token[0].length;
      if (!overlaps) return false;
      if (token[3]) return true;
      if (!referenceDate) return false;
      const [, day, month] = token;
      const [, year, refMonth, refDay] = referenceDate.match(/^(\d{4})-(\d{2})-(\d{2})$/) || [];
      return Boolean(year && Number(day) === Number(refDay) && Number(month) === Number(refMonth));
    });
    const explicit = /\b(\d{1,2})[:.,](\d{2})\s*(?:[-–—/→]|alle?|a|fino\s+alle?)\s*(\d{1,2})[:.,](\d{2})\b/i.exec(text);
    if (explicit) {
      const start = toTime(explicit[1], explicit[2]), end = toTime(explicit[3], explicit[4]);
      if (start && end) return { start, end, is24h: false };
    }
    const compactShift = allowCompact && /\b(\d{2})(\d{2})\b/.exec(text);
    const referenceYear = referenceDate.match(/^(\d{4})-/)?.[1];
    if (compactShift && compactShift[0] !== referenceYear) {
      const startHour = Number(compactShift[1]), endHour = Number(compactShift[2]);
      if (startHour <= 23 && endHour <= 24 && startHour !== endHour) {
        return { start: `${normalizeHour(startHour)}:00`, end: `${normalizeHour(endHour)}:00`, is24h: false };
      }
    }
    const hours = /\b(?:ore|h\.?)?\s*([012]?\d)\s*[-–—/→]\s*([012]?\d)\b/i.exec(text);
    if (hours && !isDateToken(hours)) {
      const startHour = Number(hours[1]), endHour = Number(hours[2]);
      if (startHour <= 23 && endHour <= 24 && startHour !== endHour) {
        return { start: `${normalizeHour(startHour)}:00`, end: `${normalizeHour(endHour)}:00`, is24h: false };
      }
    }
    const compact = /\b([012]\d)([0-5]\d)\s*[-–—/]\s*([012]\d)([0-5]\d)\b/.exec(text);
    if (compact) {
      const start = toTime(compact[1], compact[2]), end = toTime(compact[3], compact[4]);
      if (start && end) return { start, end, is24h: false };
    }
    if (/\b(mattin\w*|matt\.?|mat\.?|m\d{0,2})\b/i.test(text) && !/\d{1,2}[:.,]\d{2}/.test(text)) return { start: '08:00', end: '14:00', is24h: false };
    if (/\b(pomerig\w*|pom\.?|p\d{0,2})\b/i.test(text) && !/\d{1,2}[:.,]\d{2}/.test(text)) return { start: '14:00', end: '20:00', is24h: false };
    if (/\b(nott\w*|not\.?|n\d{0,2})\b/i.test(text) && !/\d{1,2}[:.,]\d{2}/.test(text)) return { start: '22:00', end: '06:00', is24h: false };
    if (/\b(h24|24h|guardia)\b/i.test(text)) return { start: '08:00', end: '08:00', is24h: true };
    return { start: '', end: '', is24h: false };
  }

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

  const helpers = { parseTimeRangeFromText, calcShiftDurationHours, isIncomeActiveInMonth, getExpenseMonthlyEquivalent, isExpenseActiveInMonth };
  if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
  root.RitmoCore = helpers;
})(typeof window !== 'undefined' ? window : globalThis);
