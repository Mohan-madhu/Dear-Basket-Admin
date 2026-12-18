const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAdminMilkAccounts, accountState } = require("../App_Utils/Utils/adminMilkAccounts");

const row = { dailymilkstatusid: "a", userid: "u", received_fullamount: 50,
  totalamount: 1500, payment_status: 0 };

test("legacy accounts use exact booking and customer, even for renewals", async () => {
  const calls = [];
  const rows = await loadAdminMilkAccounts({ GET_FRESH: async endpoint => {
    calls.push(endpoint);
    return { Response: endpoint === "DailyMilkBooking" ? [
      { transid: "a", userid: "wrong", paidamount: 0 },
      { transid: "b", userid: "u", paidamount: 120 },
      { transid: "a", userid: "u", paidamount: "50.00" },
    ] : [row, { ...row, dailymilkstatusid: "b", payment_status: 1, received_fullamount: 160 },
      { ...row, dailymilkstatusid: "missing" }] };
  } });
  assert.deepEqual(calls, ["DailyMilkStatus/DailyMilkAccountsDashboard", "DailyMilkBooking"]);
  assert.deepEqual(rows.map(r => [r.bucket, r.balanceamount]),
    [["paid", 0], ["pending", 40], ["other", null]]);
});

test("new responses ignore stale flags and separate no delivery from missing data", async () => {
  const rows = await loadAdminMilkAccounts({ GET_FRESH: async endpoint => {
    assert.equal(endpoint, "DailyMilkStatus/DailyMilkAccountsDashboard");
    return { Response: [
      { ...row, paidamount: 0, payment_status: 1 },
      { ...row, paidamount: 0, received_fullamount: 0 },
      { ...row, paidamount: null },
      { ...row, paidamount: 60 },
    ] };
  } });
  assert.deepEqual(rows.map(r => [r.payment_status, r.balanceamount]),
    [[0, 50], ["No delivery", 0], ["Review", null], [1, 0]]);
});

test("calculate to the paise, with quantity fallback only when delivery amount is absent", () => {
  assert.equal(accountState({ ...row, received_fullamount: null, received_quantity: 0.5,
    price: 50, paidamount: 24.99 }).balanceamount, 0.01);
  assert.equal(accountState({ ...row, paidamount: "invalid" }).bucket, "other");
});

test("payment lookup failures never become an unpaid bill", async () => {
  await assert.rejects(loadAdminMilkAccounts({ GET_FRESH: async endpoint =>
    endpoint === "DailyMilkBooking" ? {} : { Response: [row] } }), /Payments unavailable/);
});
