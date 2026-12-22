const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { accountState, paymentDetails } = require('../App_Utils/Utils/adminMilkAccounts');

// Run the same request functions as the app with accelerated timers and no network.
const source = readFileSync(require.resolve('../App_Utils/Services/APIService.js'), 'utf8')
  .replace(/^import .*$/gm, '').replaceAll('export ', '');
function transport(fetch, getItem = async () => '"session"') {
  const delays = [];
  const schedule = (fn, ms) => {
    delays.push(ms);
    return setTimeout(fn, ms === 750 ? 0 : 10);
  };
  const run = new Function('AsyncStorage', 'Config', 'fetch', 'setTimeout', '__DEV__',
    source + '; return apiRequest;')({ getItem }, { API_URL: 'qa' }, fetch, schedule, false);
  return { run, delays };
}

test('stalled milk response is aborted and retried once', async () => {
  let attempts = 0, first;
  const { run, delays } = transport(async (_, options) => {
    if (++attempts === 1) {
      first = options.signal;
      return { status: 200, text: () => new Promise(() => {}) };
    }
    return { ok: true, status: 200, text: async () => '{"Response":[]}' };
  });
  assert.deepEqual(await run('DailyMilkBooking'), { Response: [] });
  assert.equal(first.aborted, true);
  assert.deepEqual(delays, [30000, 750, 30000]);
});

test('report retries are bounded, session-specific and never replay writes', async () => {
  const offline = async () => { throw Error('Network request failed'); };
  const report = transport(offline);
  await assert.rejects(report.run('DailyMilkStatus/DailyMilkAccountsDashboard'), /Network/);
  assert.deepEqual(report.delays, [30000, 750, 30000]);
  const write = transport(offline);
  await assert.rejects(write.run('DailyMilkBooking', 'POST', {}), error =>
    error.mutationUncertain === true && /Refresh to verify/.test(error.message));
  assert.deepEqual(write.delays, [15000]);
  let session = 0;
  const changed = transport(offline, async () => JSON.stringify(++session));
  await assert.rejects(changed.run('DailyMilkBooking'), /Network/);
  assert.deepEqual(changed.delays, [30000, 750]);
});

test('payment details show the exact balance or an explicit review message', () => {
  const record = { dailymilkstatusid: 'b', userid: 'u', orderid: 'o', received_fullamount: 50,
    payment_mode: 'Razorpay', paidamount: 50 };
  const details = paymentDetails(accountState(record));
  assert.match(details, /Paid: ₹50\.00\nBalance due: ₹0\.00\nMethod: Razorpay/);
  assert.match(paymentDetails(accountState({ ...record, paidamount: 20 })), /Balance due: ₹30\.00/);
  const unknown = paymentDetails(accountState({ ...record, paidamount: null }));
  assert.match(unknown, /Needs review/);
  assert.doesNotMatch(unknown, /₹/);
});
