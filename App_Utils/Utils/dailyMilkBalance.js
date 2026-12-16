const hasAmount = value => value != null && String(value).trim() !== "" &&
    Number.isFinite(Number(value)) && Number(value) >= 0;

async function loadMilkPayments(api, userId) {
    if (!userId) throw new Error("Missing customer");
    const { Response: rows } = await api.GET_FRESH(
        "DailyMilkBooking/GetUserPaymentDetails/" + encodeURIComponent(userId)
    );
    if (!Array.isArray(rows)) throw new Error("Payment summary unavailable");

    // Older servers omit paidamount. Fetch each registration once and match
    // the exact booking, since a renewal shares the registration ID.
    const requests = new Map();
    return Promise.all(rows.map(async row => {
        if (hasAmount(row.paidamount)) return row;
        if (!row.orderid || !row.dailymilkstatusid) throw new Error("Missing booking reference");
        if (!requests.has(row.orderid)) {
            requests.set(row.orderid, api.GET_FRESH(
                "DailyMilkBooking/UserBookings/" + encodeURIComponent(row.orderid)
            ));
        }
        const { Response: bookings } = await requests.get(row.orderid);
        const booking = bookings?.find(b => b.transid === row.dailymilkstatusid && b.userid === userId);
        if (!hasAmount(booking?.paidamount)) throw new Error("Payment total unavailable");
        return { ...row, paidamount: booking.paidamount, totalamount: booking.totalamount };
    }));
}

// Use the schedule value including extras and cancellations. Older bookings
// sometimes stored just one day's price in totalamount.
function scheduledAmount(item) {
    if (hasAmount(item.fullamount)) return Number(item.fullamount);
    // A null aggregate means the dashboard could not verify the schedule.
    if (item.fullamount === null) return null;
    const stored = hasAmount(item.totalamount) ? Number(item.totalamount) : null;
    const daily = Number(item.quantity) * Number(item.price);
    const span = Date.parse(item.bookingenddate) - Date.parse(item.bookingstartdate);
    if (span === 29 * 86400000 && daily > 0 &&
        (stored === null || Math.round(stored * 100) === Math.round(daily * 100))) {
        return Math.round(daily * 3000) / 100;
    }
    return stored;
}

function combinedLitres(regular, extra) {
    if (!hasAmount(regular) || (extra != null && !hasAmount(extra))) return null;
    const total = Number(regular ?? 0) + Number(extra ?? 0);
    return hasAmount(total) ? Number(total.toFixed(4)) : null;
}

function getPaymentState(item) {
    const received = item.received_fullamount ?? (Number(item.received_baseamount || 0) +
        Number(item.received_extraamount || 0));
    const deliveredPaise = Math.round(Number(received) * 100);
    const paidPaise = Math.round(Number(item.paidamount) * 100);
    const duePaise = Math.max(0, deliveredPaise - paidPaise);
    return {
        bookedAmount: scheduledAmount(item),
        receivedAmount: deliveredPaise / 100,
        paidAmount: paidPaise / 100,
        balanceAmount: duePaise / 100,
        hasDue: duePaise > 0,
        hasReceivedMilk: deliveredPaise > 0,
        isPaid: deliveredPaise > 0 && duePaise === 0,
    };
}

module.exports = { loadMilkPayments, getPaymentState, scheduledAmount, combinedLitres };
