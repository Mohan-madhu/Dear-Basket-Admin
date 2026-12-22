const { MORNING_CUTOFF } = require('./dailyMilkFirstDate');
const { calendarDay } = require('./milkExpiryReminder');
const DAY = 86400000;
const dateKey = time => new Date(time).toISOString().slice(0, 10);

// Compare calendar days, independent of the phone's timezone and time of day.
function milkEditDates(booking, now = Date.now()) {
  const start = calendarDay(booking?.bookingstartdate);
  const end = calendarDay(booking?.bookingenddate);
  const dates = new Set();
  // Reject corrupt ranges before allocating entries for the calendar.
  if (start == null || end == null || end < start || end - start >= 366 * DAY) {
    return { valid: false, dates };
  }
  const ist = new Date(Number(now) + 330 * 60000);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const morning = String(booking.deliverytype || '').toLowerCase().includes('morning');
  const cutoff = morning ? MORNING_CUTOFF : 16 * 60 + 30;
  const today = Math.floor(ist.getTime() / DAY) * DAY;
  const first = Math.max(start, today + (minutes < cutoff ? 1 : 2) * DAY);
  for (let time = first; time <= end; time += DAY) dates.add(dateKey(time));
  return { valid: true, dates, min: dateKey(Math.min(first, end)), max: dateKey(end) };
}

function applyMilkQuantity(previous, dates, skipped, qty) {
  const entries = previous.filter(entry => !dates.has(entry.date));
  if (qty > 0) {
    for (const date of dates) if (!skipped.has(date)) entries.push({date, qty});
  }
  return entries;
}

module.exports = { milkEditDates, applyMilkQuantity };
