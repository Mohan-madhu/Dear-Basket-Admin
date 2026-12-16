const { getPaymentState, combinedLitres, scheduledAmount } = require("./dailyMilkBalance");

const valid = value => value != null && String(value).trim() !== "" &&
  Number.isFinite(Number(value)) && Number(value) >= 0;

function accountState(row) {
  const deliveredLitres = combinedLitres(row.received_quantity, row.received_extraquantity);
  const quantities = {
    deliveredLitres,
    orderedLitres: combinedLitres(row.total_qty, row.total_extra),
    scheduledAmount: scheduledAmount(row),
  };
  const delivered = row.received_fullamount ??
    (valid(deliveredLitres) && valid(row.price)
      ? deliveredLitres * Number(row.price) : null);
  if (!row.dailymilkstatusid || !row.userid || !valid(delivered) || !valid(row.paidamount)) {
    return { ...row, ...quantities, payment_status: "Review", balanceamount: null, bucket: "other" };
  }
  const state = getPaymentState({ ...row, received_fullamount: delivered });
  return {
    ...row,
    ...quantities,
    deliveredAmount: state.receivedAmount,
    balanceamount: state.balanceAmount,
    payment_status: state.hasDue ? 0 : state.isPaid ? 1 : "No delivery",
    bucket: state.hasDue ? "pending" : state.isPaid ? "paid" : "other",
  };
}

async function loadAdminMilkAccounts(api) {
  const { Response: rows } = await api.GET_FRESH("DailyMilkStatus/DailyMilkAccountsDashboard");
  if (!Array.isArray(rows)) throw new Error("Accounts unavailable");
  // Older dashboards omit paidamount. Never match renewals by registration alone.
  const payments = new Map();
  const key = (id, user) => JSON.stringify([id, user]);
  if (rows.some(row => row.dailymilkstatusid && row.paidamount === undefined)) {
    const { Response: bookings } = await api.GET_FRESH("DailyMilkBooking");
    if (!Array.isArray(bookings)) throw new Error("Payments unavailable");
    for (const booking of bookings) {
      const id = key(booking.transid, booking.userid);
      payments.set(id, payments.has(id) ? null : booking);
    }
  }
  return rows.map(row => {
    const booking = payments.get(key(row.dailymilkstatusid, row.userid));
    return accountState({
      ...row,
      paidamount: row.paidamount === undefined ? booking?.paidamount : row.paidamount,
      payment_mode: row.payment_mode ?? booking?.payment_mode,
    });
  });
}

function paymentDetails(order) {
  const amount = value => '₹' + Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2 });
  const lines = [order.productname || 'Daily Milk', 'Order ID: ' + (order.orderid || order.bookingid || '—')];
  if (order.balanceamount == null) {
    lines.push('Needs review. The delivered amount or payment could not be verified.');
  } else {
    lines.push(order.bucket === 'paid' ? 'Paid' : order.bucket === 'pending'
      ? (Number(order.paidamount) > 0 ? 'Partially paid' : 'Unpaid') : 'No delivery');
    lines.push('Delivered: ' + amount(order.deliveredAmount), 'Paid: ' + amount(order.paidamount),
      'Balance due: ' + amount(order.balanceamount));
    if (Number(order.paidamount) > 0 && order.payment_mode) lines.push('Method: ' + order.payment_mode);
  }
  return lines.join('\n');
}

module.exports = { loadAdminMilkAccounts, accountState, paymentDetails };
