const {test} = require('node:test');
const assert = require('node:assert/strict');
const {milkEditDates, applyMilkQuantity} = require('../App_Utils/Utils/milkEditDates');
const booking = {bookingstartdate:'2026-12-20',bookingenddate:'2026-12-25',deliverytype:'Morning'};
const now = Date.parse('2026-12-22T10:00:00+05:30');
test('every milk action includes tomorrow and the final delivery', () => {
  assert.deepEqual([...milkEditDates(booking,now).dates],['2026-12-23','2026-12-24','2026-12-25']);
});
test('morning and evening use their own IST cutoff at the exact minute', () => {
  for (const [deliverytype,hour] of [['Morning',14],['Evening',11]]) {
    const cutoff = Date.UTC(2026,11,22,hour);
    assert.equal(milkEditDates({...booking,deliverytype},cutoff-1).min,'2026-12-23');
    assert.equal(milkEditDates({...booking,deliverytype},cutoff).min,'2026-12-24');
  }
  assert.equal(milkEditDates(booking,Date.parse('2026-12-22T19:00Z')).min,'2026-12-24');
});
test('upcoming and single-day bookings cannot extend past their boundaries', () => {
  const future={...booking,bookingstartdate:'2026-12-25T00:00:00Z',bookingenddate:'2026-12-27'};
  const {dates}=milkEditDates(future,now);
  assert.deepEqual([...dates],['2026-12-25','2026-12-26','2026-12-27']);
  assert.deepEqual(applyMilkQuantity([],dates,new Set(['2026-12-26']),0.5),
    [{date:'2026-12-25',qty:0.5},{date:'2026-12-27',qty:0.5}]);
  assert.deepEqual([...milkEditDates({...future,bookingenddate:'2026-12-25'},now).dates],['2026-12-25']);
  assert.equal(milkEditDates(future,Date.parse('2026-12-28')).dates.size,0);
});
test('invalid, reversed and excessive ranges return immediately without editable dates',()=>{
  for(const bookingenddate of [null,'2026-12-01','2026-12-32','bad','9999-12-31']){
    const range=milkEditDates({...booking,bookingenddate},now);
    assert.equal(range.valid,false);
    assert.equal(range.dates.size,0);
  }
});
