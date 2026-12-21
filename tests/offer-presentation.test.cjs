const test=require('node:test'),assert=require('node:assert/strict');
const {offerIsActive,formatOfferDate}=require('../App_Utils/Utils/offerPresentation');
test('offer badges respect boolean, numeric and string status values',()=>{
  for(const value of [true,1,'1','true','TRUE'])assert.equal(offerIsActive(value),true);
  for(const value of [false,0,'0','false',null,undefined,''])assert.equal(offerIsActive(value),false);
});
test('offer dates retain the stored calendar day, including timezone-stamped SQL dates',()=>{
  assert.equal(formatOfferDate('2026-12-21T00:00:00.000Z'),formatOfferDate('2026-12-21'));
  assert.match(formatOfferDate('2026-12-21'),/21.*Dec.*2026/);
});
test('missing and malformed dates have a readable fallback instead of crashing offer cards',()=>{
  for(const value of [null,undefined,'garbage','2026-02-31','2026-13-01',''])assert.equal(formatOfferDate(value),'Date unavailable');
});
