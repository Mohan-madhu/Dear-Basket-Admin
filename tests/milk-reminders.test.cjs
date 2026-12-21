const test = require('node:test'), assert = require('node:assert/strict');
const { calendarDay, findActiveMilkBookings, getMilkExpiryReminder } = require('../App_Utils/Utils/milkExpiryReminder');
const now = new Date('2026-12-20T06:00:00Z');
const booking = { transid:'a', productid:'milk-a', quantity:1, deliverytype:'Evening', status:1, bookingstartdate:'2026-12-01', bookingenddate:'2026-12-23' };
test('unrelated products, long bookings and inactive records do not hide a due reminder', () => {
  const long = { ...booking, transid:'b',productid:'milk-b',bookingenddate:'2027-01-20' };
  const due = getMilkExpiryReminder([booking,long,{...long,status:0}],now);
  assert.deepEqual(due.bookings,[booking]); assert.equal(due.daysRemaining,3);
});
test('inactive, invalid, future and expired bookings never trigger active expiry reminders', () => {
  const rows=[{...booking,status:0},{...booking,bookingenddate:'2026-12-19'},
    {...booking,bookingstartdate:'2026-12-21'},{...booking,bookingenddate:'garbage'}, {...booking,bookingenddate:'2026-02-31'}];
  assert.deepEqual(findActiveMilkBookings(rows,now),[]); assert.equal(getMilkExpiryReminder(rows,now),null);
  assert.equal(calendarDay(new Date('invalid')),null);
});
test('today and day seven are inclusive, day eight is outside the reminder window', () => {
  for(const days of [0,7]) assert.equal(getMilkExpiryReminder([{...booking,bookingenddate:`2026-12-${20+days}`}],now).daysRemaining,days);
  assert.equal(getMilkExpiryReminder([{...booking,bookingenddate:'2026-12-28'}],now),null);
  assert.equal(getMilkExpiryReminder([],now),null);
});
test('only a continuous same-product, same-round renewal of sufficient quantity covers a booking', () => {
  const renewal={...booking,transid:'renewed',bookingstartdate:'2026-12-24',bookingenddate:'2027-01-22'};
  assert.equal(getMilkExpiryReminder([booking,renewal],now),null);
  for(const patch of [{productid:'other'},{deliverytype:'Morning'},{quantity:0.5},{bookingstartdate:'2026-12-25'},{status:0}]) {
    assert.equal(getMilkExpiryReminder([booking,{...renewal,...patch}],now).daysRemaining,3);
  }
});
test('reminders use the IST calendar date across UTC midnight', () => {
  const ends={...booking,bookingenddate:'2026-12-21'};
  assert.equal(getMilkExpiryReminder([ends],new Date('2026-12-20T20:00:00Z')).daysRemaining,0);
  assert.equal(getMilkExpiryReminder([ends],new Date('2026-12-21T19:00:00Z')),null);
});
test('actual reminder controller resets stale timers and only lists expiring bookings', () => {
  const source=require('node:fs').readFileSync(require.resolve('../App/Screens/DailyMilkRegistrationScreen.js'),'utf8');
  const body=source.slice(source.indexOf('  const checkBookingExpiry ='),source.indexOf('  const handleBirthdayAnimationComplete'));
  let visible=true,days,items,pending;
  const ref={current:3}; const cleared=[];
  const check=Function('getMilkExpiryReminder','clearTimeout','setTimeout','expiryTimerRef','setShowExpiryNotification','setDaysRemaining','setExpiringBookings',body+';return checkBookingExpiry;')(
    rows=>getMilkExpiryReminder(rows,now),id=>cleared.push(id),fn=>{pending=fn;return 4;},ref,v=>visible=v,v=>days=v,v=>items=v);
  check([booking],[booking]); assert.equal(visible,false); assert.equal(days,3); assert.deepEqual(items,[booking]); pending(); assert.equal(visible,true);
  check([],[]); assert.equal(visible,false); assert.deepEqual(cleared,[3,4]);
  assert.match(source,/const isExpired = daysRemaining < 0/);
  assert.match(source,/Booking Ends Today/);
});

const phaseSource = require('node:fs').readFileSync(require.resolve('../App/Screens/DailyMilkManagement/dailyMilkUtils.js'),'utf8');
const phaseUtils = Function('calendarDay','validBookingDates',phaseSource.replace(/^import .*$/gm,'').replaceAll('export ','')+';return {getBookingPhase,formatDisplayDate};')(calendarDay,require('../App_Utils/Utils/milkExpiryReminder').hasValidBookingDates);
test('current manager phase excludes inactive and reversed dates and uses inclusive IST days',()=>{
  const rows=[{...booking,status:0},{...booking,status:3},{...booking,bookingstartdate:'2026-12-25'}];
  assert.equal(phaseUtils.getBookingPhase(rows,now).phase,'not_booked');
  const ends={...booking,bookingenddate:'2026-12-21'};
  assert.equal(phaseUtils.getBookingPhase([ends],new Date('2026-12-20T20:00:00Z')).phase,'active');
  assert.equal(phaseUtils.getBookingPhase([ends],new Date('2026-12-21T19:00:00Z')).phase,'expired');
  assert.equal(phaseUtils.getBookingPhase([{...booking,bookingstartdate:'2026-12-22'}],now).phase,'future');
});
test('current customer manager reminder renews the selected due booking instead of the longest booking',()=>{
  const source=require('node:fs').readFileSync(require.resolve('../App/Screens/DailyMilkManagement/DailyMilkManagerScreen.js'),'utf8');
  const active=source.slice(source.indexOf('if (phaseInfo.phase === "active")'));
  assert.match(active,/expiryReminder.bookings.map/);
  const callback=active.match(/onPress=\{\(\) => \{([\s\S]*?)\}\}/)[1];
  let selected,mode;
  Function('booking','setRenewalBooking','setModeOverride',callback)(booking,v=>selected=v,v=>mode=v);
  assert.equal(selected,booking);assert.equal(mode,'renewal');
  const body=source.slice(source.indexOf('const renewalSource = useMemo(() => {')+'const renewalSource = useMemo(() => {'.length,source.indexOf('}, [renewalBooking,'));
  const long={...booking,transid:'long',bookingenddate:'2027-01-20'};
  const selectedRows=Function('renewalBooking','hasValidBookingDates','phaseInfo',body)(selected,require('../App_Utils/Utils/milkExpiryReminder').hasValidBookingDates,{latestBooking:long,validBookings:[long,booking]});
  assert.deepEqual(selectedRows,[booking]);
});
