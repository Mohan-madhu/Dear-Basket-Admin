const test = require('node:test');
const assert = require('node:assert/strict');
const { variantDiscount, cartPricing } = require('../App_Utils/Utils/productPricing');
const { accountState } = require('../App_Utils/Utils/adminMilkAccounts');
const { scheduledAmount, getPaymentState } = require('../App_Utils/Utils/dailyMilkBalance');
const { loadActiveMilkBookings } = require('../App_Utils/Utils/activeMilkPayments');

test('discounts follow the original and selling prices even with stale percentages', () => {
  for (const [baseprice, sellingprice, discountpercentage, expected] of [
    ['100', '50', 25, 50], [45, 3, 13, 93.33], [100, 70, 13, 30],
    [100, 0, 2, 100], [0, 0, 15, 0], [50, '', 10, 0],
  ]) {
    assert.equal(variantDiscount({ baseprice, sellingprice, discountpercentage }), expected);
  }
});

test('cart totals use the selling price, preserving paise', () => {
  const item = { baseprice: 100, price: 50, discount: 25, orderquantity: 2 };
  assert.deepEqual(cartPricing(item), {
    pricePerItem: 50, discount: 50, totalPrice: 100, originalTotal: 200,
  });
  assert.equal(cartPricing({ ...item, price: '33.33', orderquantity: 3 }).totalPrice, 99.99);
});

const booking = { transid: 'b', userid: 'u', quantity: 0.5, price: 50, totalamount: 25,
  bookingstartdate: '2026-12-01', bookingenddate: '2026-12-30', paidamount: 50 };

test('only a 30-day legacy total is expanded, without changing dues', () => {
  assert.equal(scheduledAmount(booking), 750);
  assert.equal(scheduledAmount({ ...booking, quantity: 1, price: 40, totalamount: 40 }), 1200);
  assert.equal(scheduledAmount({ ...booking, bookingenddate: '2026-12-01' }), 25);
  assert.equal(scheduledAmount({ ...booking, totalamount: 725 }), 725);
  const state = getPaymentState({ ...booking, fullamount: 800, received_fullamount: 50 });
  assert.equal(state.bookedAmount, 800);
  assert.equal(state.balanceAmount, 0);
});

const account = { dailymilkstatusid: 'b', userid: 'u', received_quantity: '22',
  received_extraquantity: '3', price: 40, paidamount: 50, total_qty: 30, total_extra: 4 };

test('ordered and delivered quantities include extras once, even without a delivered total', () => {
  const row = accountState(account);
  assert.equal(row.orderedLitres, 34);
  assert.equal(row.deliveredLitres, 25);
  assert.equal(row.deliveredAmount, 1000);
  assert.equal(row.balanceamount, 950);
  assert.equal(accountState({ ...account, received_fullamount: 1000 }).balanceamount, 950);
  assert.equal(accountState({ ...account, received_quantity: null }).balanceamount, null);
});

test('matched schedules override stale totals and missing aggregates remain unknown', async () => {
  const load = async row => (await loadActiveMilkBookings({
    GET_FRESH: async path => ({ Response: path === 'DailyMilkBooking' ? [booking] : [row] }),
  }))[0];
  const active = await load({ ...account, fullamount: 1700, received_fullamount: 100 });
  assert.equal(active.scheduledAmount, 1700);
  assert.equal(active.payment.pending, 50);
  const unknown = await load({ ...account, fullamount: null, received_quantity: null });
  assert.equal(unknown.scheduledAmount, null);
  assert.equal(unknown.payment.pending, null);
});
