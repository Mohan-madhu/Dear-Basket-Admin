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

function getPaymentState(item) {
    const received = item.received_fullamount ?? (Number(item.received_baseamount || 0) +
        Number(item.received_extraamount || 0));
    const deliveredPaise = Math.round(Number(received) * 100);
    const paidPaise = Math.round(Number(item.paidamount) * 100);
    const duePaise = Math.max(0, deliveredPaise - paidPaise);
    return {
        bookedAmount: Number(item.totalamount ?? item.fullamount ?? 0),
        receivedAmount: deliveredPaise / 100,
        paidAmount: paidPaise / 100,
        balanceAmount: duePaise / 100,
        hasDue: duePaise > 0,
        hasReceivedMilk: deliveredPaise > 0,
        isPaid: deliveredPaise > 0 && duePaise === 0,
    };
}

module.exports = { loadMilkPayments, getPaymentState };
