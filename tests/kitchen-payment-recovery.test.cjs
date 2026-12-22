const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../App/Screens/DearKitchen/DearKitchenCheckoutScreen.js'),'utf8');
const handler=source.slice(source.indexOf('const placeOrder ='),source.indexOf('const updateQuantity ='));
test('Foodie retries keep the pending order through checkout and verification uncertainty',async()=>{
  const noop=()=>{}, saved=new Map(), ids=[], alerts=[];
  let stage='checkout', cancels=0, clears=0;
  const env={
    placingOrder:false, checkoutInFlightRef:{current:false}, validate:noop, paymentMethod:'ONLINE',
    selectedDeliveryDate:'2030-01-01', userData:{}, kitchenId:'k',selectedSlot:{},selectedMealType:{},
    address:'address',city:'test',state:'test',pincode:'123456',latitude:'1',longitude:'2',specialInstructions:'',cart:[],
    buildDearKitchenOrderPayload:()=>({userid:'u',totalamount:120}),
    buildDearKitchenOrderItems:noop, buildDearKitchenOrderId:()=>String(ids.length+1),
    getDearKitchenAddressKey:()=> 'address',setPlacingOrder:noop,setGlobalLoading:noop,
    Storage:{getData:k=>saved.get(k),storeRequired:(k,v)=>saved.set(k,v),storeData:noop,removeData:k=>saved.delete(k)},
    DearKitchenAPI:{POST:(_,body)=>{ids.push(body.orderid);return [body]},PUT:()=>cancels++},
    payWithRazorpay:async data=>{assert.equal(data.expectedAmount,120);if(stage)throw {stage,cause:{code:0}}},
    Alert:{alert:title=>alerts.push(title)},console:{error:noop},clearCartBySource:noop,dispatch:()=>clears++,
    getUserFacingErrorMessage:e=>{throw e}
  };
  const run=Function(...Object.keys(env),handler+';return placeOrder')(...Object.values(env));
  await run();
  stage='verify';
  await run();
  assert.equal(cancels,0);
  assert.equal(clears,0);
  assert.equal(saved.size,1);
  assert.deepEqual(alerts,['Payment unconfirmed','Payment unconfirmed']);
  stage=null;
  await run();
  assert.deepEqual(ids,['1','1','1']);
  assert.equal(clears,1);
  assert.equal(saved.size,0);
});
