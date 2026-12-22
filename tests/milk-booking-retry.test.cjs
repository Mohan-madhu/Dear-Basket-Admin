const {test}=require('node:test');
const assert=require('node:assert/strict');
const {submitBooking}=require('../App_Utils/Utils/milkBookingRequest');
test('response loss retains booking and transaction IDs until success',async()=>{
  const map=new Map(), attempts=[];
  const storage={getData:k=>map.get(k),storeRequired:(k,v)=>map.set(k,v),removeData:k=>map.delete(k)};
  const api={POST:async(_,data)=>{attempts.push(data);if(attempts.length<3)throw Error('timeout');}};
  let id=0;
  const send=quantity=>submitBooking(storage,api,()=>String(++id),{userid:'u',productid:'m',quantity,renewal:0});
  await assert.rejects(send(1));
  await assert.rejects(send(1));
  assert.deepEqual(attempts[0],attempts[1]);
  await send(2);
  assert.notEqual(attempts[0].bookingid,attempts[2].bookingid);
  assert.equal(map.size,0);
});
