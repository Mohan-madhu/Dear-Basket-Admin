const { accountState } = require('./adminMilkAccounts');
const { scheduledAmount } = require('./dailyMilkBalance');

const key = (booking, user) => booking && user ? JSON.stringify([booking, user]) : null;
const money = value => value == null ? '—' : '₹' + value.toLocaleString('en-IN');

async function loadActiveMilkBookings(api) {
    const [{ Response: bookings }, { Response: accounts }] = await Promise.all([
        api.GET_FRESH('DailyMilkBooking'),
        api.GET_FRESH('DailyMilkStatus/DailyMilkAccountsDashboard'),
    ]);
    if (!Array.isArray(bookings) || !Array.isArray(accounts)) {
        throw new Error('Milk balances unavailable');
    }

    // A renewal shares a registration, but has its own delivery and payment ledger.
    const deliveries = new Map();
    for (const row of accounts) {
        const id = key(row.dailymilkstatusid, row.userid);
        if (id) deliveries.set(id, deliveries.has(id) ? null : row);
    }
    const counts = new Map();
    for (const booking of bookings) {
        const id = key(booking.transid, booking.userid);
        counts.set(id, (counts.get(id) || 0) + 1);
    }
    return bookings.map(booking => {
        const id = key(booking.transid, booking.userid);
        const row = counts.get(id) === 1 && deliveries.get(id);
        const account = accountState({ ...row, paidamount: booking.paidamount });
        const known = account.balanceamount !== null;
        return {
            ...booking,
            scheduledAmount: scheduledAmount({ ...booking,
                fullamount: row?.fullamount === undefined ? booking.fullamount : row.fullamount }),
            payment: {
                payable: known ? account.deliveredAmount : null,
                paid: known ? Number(booking.paidamount) : null,
                pending: account.balanceamount,
                hasDue: account.bucket === 'pending',
                isPaid: account.bucket === 'paid',
            },
        };
    });
}

function getPaymentStatus({ payment }) {
    const { pending, paid, isPaid, hasDue } = payment;
    if (hasDue) return { ...payment, text: paid ? 'Partially paid' : 'Unpaid',
        amount: money(pending) + ' due', color: '#B45309', bgColor: '#FEF3C7' };
    if (isPaid) return { ...payment, text: 'Paid', amount: money(paid),
        color: '#047857', bgColor: '#D1FAE5' };
    return { ...payment, text: pending === null ? 'Needs review' : 'Nothing due yet',
        amount: money(pending), color: '#475569', bgColor: '#F1F5F9' };
}

function collectionTotals(bookings) {
    let delivered = 0, due = 0, excluded = 0;
    for (const { payment } of bookings) {
        if (payment.pending === null) {
            excluded++;
            continue;
        }
        delivered += Math.round(payment.payable * 100);
        due += Math.round(payment.pending * 100);
    }
    // Credit on one booking must never cancel another booking's debt.
    const known = bookings.length > excluded;
    return {
        totalRevenue: known ? delivered / 100 : null,
        pendingPayment: known ? due / 100 : null,
        collection: delivered ? Math.floor(100 * (delivered - due) / delivered) + '%' : '—',
        excluded,
    };
}

module.exports = { loadActiveMilkBookings, getPaymentStatus, collectionTotals, money };
