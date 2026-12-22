import { calendarDay, hasValidBookingDates as validBookingDates } from "../../../App_Utils/Utils/milkExpiryReminder";

export function normalizeDate(input) {
  const day = calendarDay(input);
  return day === null ? null : new Date(day);
}

export function hasValidBookingDates(booking) {
  return validBookingDates(booking);
}

export function getValidBookings(bookings) {
  return Array.isArray(bookings) ? bookings.filter((booking) => Number(booking?.status) === 1 && hasValidBookingDates(booking)) : [];
}

export function getBookingPhase(bookings, now = new Date()) {
  const today = normalizeDate(now);
  const validBookings = getValidBookings(bookings).sort((a, b) => {
    const aEnd = normalizeDate(a.bookingenddate)?.getTime() || 0;
    const bEnd = normalizeDate(b.bookingenddate)?.getTime() || 0;
    return bEnd - aEnd;
  });

  if (!today || validBookings.length === 0) {
    return {
      phase: "not_booked",
      activeBookings: [],
      latestBooking: null,
      validBookings: [],
    };
  }

  const activeBookings = validBookings.filter((booking) => {
    const start = normalizeDate(booking.bookingstartdate);
    const end = normalizeDate(booking.bookingenddate);
    return start && end && today >= start && today <= end;
  });

  if (activeBookings.length > 0) {
    return {
      phase: "active",
      activeBookings,
      latestBooking: activeBookings[0],
      validBookings,
    };
  }

  const futureBookings = validBookings
    .filter((booking) => {
      const start = normalizeDate(booking.bookingstartdate);
      return start && today < start;
    })
    .sort((a, b) => {
      const aStart = normalizeDate(a.bookingstartdate)?.getTime() || 0;
      const bStart = normalizeDate(b.bookingstartdate)?.getTime() || 0;
      return aStart - bStart;
    });

  if (futureBookings.length > 0) {
    return {
      phase: "future",
      activeBookings: futureBookings,
      latestBooking: futureBookings[0],
      validBookings,
    };
  }

  return {
    phase: "expired",
    activeBookings: [],
    latestBooking: validBookings[0],
    validBookings,
  };
}

export function formatDisplayDate(value) {
  const date = normalizeDate(value);
  if (!date) return "N/A";
  return date.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
