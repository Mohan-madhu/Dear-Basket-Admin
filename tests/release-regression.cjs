// Run with node tests/release-regression.cjs from the Admin repository (Node 18+).
// Run actual screen handlers with in-memory storage, transport and native checkout doubles.
// No device, SQL Server or payment provider is contacted.
const fs = require('node:fs'),
  screens = 'App/Screens/',
  services = 'App_Utils/Services/';
const assert = require('node:assert/strict'),
  read = p => fs.readFileSync(p, 'utf8').replaceAll('\r\n', '\n'),
  noop = () => {},
  storage = new Map(),
  events = [],
  lines = new Map(),
  orders = new Set(),
  uuidv4 = require('crypto').randomUUID;
let detailAttempts = 0,
  drop = true,
  success = false,
  nativeFailure = false;
const rp = read(services + 'RazorpayService.js').replace(/^import .*$/gm, '').replaceAll('export ', '');
const pay = new Function('API', 'getUserFacingErrorMessage', 'require', 'checkoutErrorMessage', rp + ';return payWithRazorpay')({
  POST: async endpoint => endpoint === 'Payment/create-order' ? {
    keyId: 'qa',
    amount: 12000,
    razorpayOrderId: 'rp'
  } : {
    success,
    message: 'Verification response'
  }
}, e => e.message, () => ({
  open: async () => {
    if (nativeFailure) throw { code: nativeFailure === 'dismiss' ? 2 : 0, description: '{"error":{"code":"BAD_REQUEST_ERROR"}}' };
    return { razorpay_payment_id: 'fixture' };
  }
}), require('../App_Utils/Utils/paymentErrorMessage').checkoutErrorMessage);
const API = {
  POST: async (route, data) => {
    if (route === 'ProductOrder') {
      orders.add(data.productorderid);
      return {
        message: 'Product order created successfully.'
      };
    }
    detailAttempts++;
    lines.set(data.productorderdetailsid, data.productname);
    if (drop) {
      drop = false;
      throw Error('lost response');
    }
    return {
      message: 'Order detail created successfully.'
    };
  }
};
const env = {
  API,
  uuidv4,
  Storage: {
    storeRequired: (k, v) => storage.set(k, v),
    getData: k => storage.get(k),
    removeData: k => storage.delete(k)
  },
  cart: ['Rice', 'Tea'].map((productname, i) => ({
    productname,
    productid: 'p' + i,
    variantid: uuidv4(),
    orderquantity: 1,
    price: 50
  })),
  log: noop,
  console: {
    log: noop
  },
  setIsPlacingOrder: noop,
  checkoutInProgress: {
    current: false
  },
  isPlacingOrder: false,
  paymentMethod: 'ONLINE',
  deliveryOption: 1,
  fastDeliveryEnabled: true,
  canUseDailyMilkGrocery: false,
  userData: {
    transid: 'QA',
    name: 'QA'
  },
  address: 'New address',
  city: 'Chennai',
  state: 'TN',
  postalcode: '600001',
  latitude: 13,
  longitude: 80,
  total: 100,
  taxpercentage: 0,
  deliveryfee: 20,
  NORMAL_DELIVERY_CHARGE: 20,
  validateCartStockBeforeOrder: async () => ({
    isValid: true
  }),
  setLoading: noop,
  payWithRazorpay: pay,
  Toaster: {
    errortop: x => events.push(x),
    successtop: x => events.push(x),
    infotop: x => events.push(x)
  },
  Alert: {
    alert: (...x) => events.push(x)
  },
  getUserFacingErrorMessage: e => e.message,
  dispatch: () => events.push('clear'),
  clearNormalCart: noop,
  navigation: {
    navigate: noop
  }
};
const cartSrc = read(screens + 'ViewCartScreen.js');
const run = new Function(...Object.keys(env), cartSrc.slice(cartSrc.indexOf('const ProceeedToPay ='), cartSrc.indexOf('// Progress Indicator Component')) + ';return ProceeedToPay')(...Object.values(env));
(async () => {
  await Promise.all([run(), run()]);
  assert.equal(lines.size, 1);
  assert.equal(detailAttempts, 1);
  await run();
  assert.deepEqual([...lines.values()], ['Rice', 'Tea']);
  assert.equal(orders.size, 1);
  assert.ok([...orders][0]);
  assert.doesNotMatch(events.at(-1)[1], /payment received/i);
  assert.equal(events.at(-1)[0], 'Payment unconfirmed');
  assert.ok(!events.includes('clear'));
  assert.equal(storage.size, 1);
  success = true;
  await run();
  assert.equal(lines.size, 2);
  assert.equal(events.at(-1), 'clear');
  assert.equal(storage.size, 0);
  nativeFailure = true;
  let cancelledOrder;
  API.PUT = async (route, body) => {
    assert.equal(route, 'ProductOrder/cancel');
    cancelledOrder = body.productorderid;
  };
  await run();
  assert.equal(cancelledOrder, undefined);
  assert.equal(storage.size, 1);
  assert.equal(events.at(-1)[0], 'Payment unconfirmed');
  nativeFailure = 'dismiss';
  await run();
  assert.ok(cancelledOrder);
  assert.deepEqual(events.at(-1), ['Checkout closed', 'Payment cancelled.']);
  assert.equal(storage.size, 0);
  console.log('native exit + unpaid cleanup + readable checkout dialog PASS');
  console.log('retry + double tap + payment rejection and success PASS');
  const src = read(services + 'APIService.js').replace(/^import .*$/gm, '').replaceAll('export ', '');
  let page = 'Main';
  const request = new Function('AsyncStorage', 'navigationRef', 'Config', 'fetch', src + ';return fetchWithTimeout')({
    getItem: k => storage.get(k),
    multiRemove: ks => ks.forEach(k => storage.delete(k)),
    removeItem: k => storage.delete(k)
  }, {
    isReady: () => true,
    resetRoot: x => page = x.routes[0].name
  }, {}, async () => new Response('expired', {
    status: 401
  }));
  for (const key of ['USER', 'DATA', 'USERID', 'ROLE', 'ACCESS_TOKEN']) storage.set(key, '"new"');
  const call = t => request('qa', {
    headers: {
      Authorization: 'Bearer ' + t
    }
  }, 100);
  await assert.rejects(call('old'));
  assert.equal(storage.size, 5);
  await assert.rejects(call('new'), /session expired/i);
  assert.equal(storage.size, 0);
  assert.equal(page, 'Login');
  const login = read(screens + 'Common/Login.js');
  const startup = new Function('Storage', 'navigation', login.slice(login.indexOf('const CheckAlreadyLoggedIn'), login.indexOf('useEffect(() =>')) + ';return CheckAlreadyLoggedIn')({
    getData: k => storage.get(k)
  }, {
    replace: k => page = k
  });
  storage.set('USER', {});
  storage.set('ROLE', 'USER');
  await startup();
  assert.equal(page, 'Login');
  storage.set('ACCESS_TOKEN', 'new');
  await startup();
  assert.equal(page, 'Main');
  console.log('401 + stale response + restart PASS');
})().catch(e => {
  console.log(events);
  console.error(e);
  process.exitCode = 1;
});
