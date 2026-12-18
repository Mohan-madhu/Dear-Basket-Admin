const test = require('node:test');
const assert = require('node:assert/strict');
const { loadActiveMilkBookings, getPaymentStatus, collectionTotals } =
    require('../App_Utils/Utils/activeMilkPayments');

const booking = (transid, paidamount) => ({
    transid, userid: 'user', dailymilkregistrationid: 'shared', paidamount, totalamount: 1500,
});
const delivery = (dailymilkstatusid, received_fullamount) => ({
    dailymilkstatusid, userid: 'user', received_fullamount,
});
const load = (bookings, accounts) => loadActiveMilkBookings({
    GET_FRESH: async path => ({ Response: {
        DailyMilkBooking: bookings,
        'DailyMilkStatus/DailyMilkAccountsDashboard': accounts,
    }[path] }),
});

test('full payment, partial payment and unpaid renewals use delivered milk only', async () => {
    const rows = await load([booking('a', '50'), booking('b', 120), booking('c', 0)], [
        { ...delivery('c', 80), payment_status: 1 },
        delivery('b', 160), { ...delivery('a', 50), payment_status: 0 },
        { ...delivery('a', 900), userid: 'another' },
    ]);
    assert.equal(getPaymentStatus(rows[0]).text, 'Paid');
    assert.equal(rows[0].payment.pending, 0);
    const pending = rows.filter(row => getPaymentStatus(row).hasDue);
    assert.deepEqual(pending.map(row => [row.transid, row.payment.pending]), [['b', 40], ['c', 80]]);
    assert.equal(collectionTotals(pending).totalRevenue, 240);
    assert.equal(collectionTotals(rows).totalRevenue, 290);
    assert.equal(collectionTotals(rows).pendingPayment, 120);
});

test('collection caps credit per booking and never divides by zero', async () => {
    const rows = await load([booking('a', 300), booking('b', 0), booking('c', 5)],
        [delivery('a', 50), delivery('b', 50), delivery('c', 0)]);
    assert.equal(collectionTotals(rows).collection, '50%');
    assert.equal(collectionTotals([rows[2]]).collection, '—');
    assert.equal(collectionTotals([]).collection, '—');
    assert.equal(getPaymentStatus(rows[2]).hasDue, false);
});

test('missing, cross-customer and ambiguous matches cannot create a bill', async () => {
    const rows = await load([booking('a', 0), booking('b', 0), booking('c', 0), booking(null, 0)], [
        { ...delivery('a', 50), userid: 'another' }, delivery('b', 30), delivery('b', 30),
        delivery('c', null), delivery(null, 100),
    ]);
    assert.ok(rows.every(row => !row.payment.hasDue && getPaymentStatus(row).text === 'Needs review'));
    assert.equal(collectionTotals(rows).excluded, 4);
    assert.equal(collectionTotals(rows).totalRevenue, null);
});

test('one paise outstanding stays pending even if nearly fully collected', async () => {
    const rows = await load([booking('a', 24.99)],
        [{ ...delivery('a', null), price: 50, received_quantity: 0.5 }]);
    assert.equal(rows[0].payment.pending, 0.01);
    assert.equal(rows[0].payment.hasDue, true);
    assert.notEqual(collectionTotals(rows).collection, '100%');
});
