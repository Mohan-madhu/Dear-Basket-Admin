const DAY = 86400000;
function calendarDay(value) {
  if (!value) return null;
  try {
  const text = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)
    ? value.slice(0, 10)
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(value);
  const time = Date.parse(text + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text ? time : null;
  } catch (_) { return null; }
}
function hasValidBookingDates(booking) {
  const start = calendarDay(booking?.bookingstartdate), end = calendarDay(booking?.bookingenddate);
  return start !== null && end !== null && start <= end;
}
function findActiveMilkBookings(bookings, now = new Date()) {
  const today = calendarDay(now);
  if (today === null) return [];
  return (Array.isArray(bookings) ? bookings : []).filter(b => Number(b?.status) === 1 && hasValidBookingDates(b) &&
    calendarDay(b.bookingstartdate) <= today && calendarDay(b.bookingenddate) >= today);
}
function getMilkExpiryReminder(bookings, now = new Date()) {
  const today = calendarDay(now);
  if (today === null) return null;
  const approved = (Array.isArray(bookings) ? bookings : []).filter(b => Number(b?.status) === 1 && hasValidBookingDates(b));
  const key = value => String(value || '').trim().toLowerCase();
  const due = findActiveMilkBookings(approved, now).filter(b => {
    const end = calendarDay(b.bookingenddate);
    if (end - today > 7 * DAY) return false;
    // Only a continuous renewal of the same product and round covers this booking.
    return !approved.some(next => next !== b && key(b.productid) && key(next.productid) === key(b.productid) &&
      key(next.deliverytype) === key(b.deliverytype) && Number(next.quantity) >= Number(b.quantity) &&
      calendarDay(next.bookingstartdate) > today && calendarDay(next.bookingstartdate) <= end + DAY &&
      calendarDay(next.bookingenddate) > end);
  }).sort((a, b) => calendarDay(a.bookingenddate) - calendarDay(b.bookingenddate));
  return due.length ? { bookings: due, daysRemaining: (calendarDay(due[0].bookingenddate) - today) / DAY } : null;
}
module.exports = { calendarDay, hasValidBookingDates, findActiveMilkBookings, getMilkExpiryReminder };
