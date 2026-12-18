const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getPaymentState, loadMilkPayments } = require('../App_Utils/Utils/dailyMilkBalance');

const summary = { dailymilkstatusid: 'b1', orderid: 'reg', received_fullamount: 50, balanceamount: 1450 };
const booking = { transid: 'b1', userid: 'customer', paidamount: 50, totalamount: 1500 };
const api = (rows, bookings) => ({
    async GET_FRESH(path) {
        if (path === 'DailyMilkBooking/GetUserPaymentDetails/customer') return { Response: rows };
        assert.equal(path, 'DailyMilkBooking/UserBookings/reg');
        return { Response: bookings };
    }
});

test('payment refresh clears a delivered bill even on the older API', async () => {
    const records = [{ ...booking, paidamount: 0 }];
    const client = api([summary], records);
    const read = async () => getPaymentState((await loadMilkPayments(client, 'customer'))[0]);
    assert.equal((await read()).balanceAmount, 50);
    records[0].paidamount = 50;
    const state = await read();
    assert.equal(state.balanceAmount, 0);
    assert.equal(state.isPaid, true);
    assert.equal(state.hasDue, false);
    assert.equal(state.bookedAmount, 1500);
});

test('renewals sharing a registration use separate paid amounts', async () => {
    const rows = [summary, { ...summary, dailymilkstatusid: 'b2' }];
    const bookings = [{ ...booking, transid: 'b2', paidamount: 20 }, booking];
    const result = await loadMilkPayments(api(rows, bookings), 'customer');
    assert.deepEqual(result.map(row => getPaymentState(row).balanceAmount), [0, 30]);
});

test('missing payment records and other accounts cannot be shown as unpaid', async () => {
    for (const records of [[], [{ ...booking, userid: 'another' }], [{ ...booking, paidamount: null }]]) {
        await assert.rejects(loadMilkPayments(api([summary], records), 'customer'));
    }
});

test('new deliveries after settlement only add the new amount, even with a PAID flag', async () => {
    const [row] = await loadMilkPayments(api([{ ...summary, paidamount: '50.00',
        received_fullamount: '62.25', payment_status: 'PAID' }]), 'customer');
    assert.equal(getPaymentState(row).balanceAmount, 12.25);
    assert.equal(getPaymentState(row).isPaid, false);
});

test('no deliveries are pending and overpayments never produce negative dues', () => {
    assert.equal(getPaymentState({ paidamount: 0, received_fullamount: 0 }).isPaid, false);
    assert.equal(getPaymentState({ paidamount: 75, received_fullamount: 50 }).balanceAmount, 0);
});
