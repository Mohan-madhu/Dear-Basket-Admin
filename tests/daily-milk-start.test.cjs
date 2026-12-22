const { test } = require('node:test');
const assert = require('node:assert/strict');
const { firstMilkDate } = require('../App_Utils/Utils/dailyMilkFirstDate');

for (const [time, expected] of [
  ['2026-12-14T19:29:59.999+05:30', '2026-12-15'],
  ['2026-12-14T19:30:00+05:30', '2026-12-16'],
  ['2026-12-14T20:00:00+05:30', '2026-12-16'],
  ['2026-12-14T21:29:59+05:30', '2026-12-16'],
  ['2026-12-14T23:59:59+05:30', '2026-12-16'],
  ['2026-12-15T00:00:00+05:30', '2026-12-16'],
  ['2026-12-31T16:00:00Z', '2027-01-02'],
  ['2028-02-28T13:59:00Z', '2028-02-29'],
]) {
  test(time, () => assert.equal(firstMilkDate(Date.parse(time)), expected));
}
