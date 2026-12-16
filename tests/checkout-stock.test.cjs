const test = require('node:test');
const assert = require('node:assert/strict');
const read = file => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', file), 'utf8');
const { discountPercent } = require('../App_Utils/Utils/productPricing');

test('checkout refreshes prices before payment and enforces stock and purchase limits', async () => {
  const screen = read('App/Screens/ViewCartScreen.js');
  const source = screen.slice(screen.indexOf('const formatCurrency'), screen.indexOf('const getPartnerLetter')) +
    screen.slice(screen.indexOf('const validateCartStockBeforeOrder'), screen.indexOf('const ProceeedToPay'));
  const item = { variantid: 'A', orderquantity: 2, price: 50, quantity: 20, productname: 'Rice' };
  const variant = { variantid: 'a', stockquantity: 20, isactive: 1, sellingprice: 60, baseprice: 100 };
  const API = { GET_FRESH: async () => ({ Response: [variant] }) };
  const check = Function('API','cart','discountPercent','dispatch','refreshGroceryVariants',
    source + ';return validateCartStockBeforeOrder')(API, [item], discountPercent,
      updates => Object.assign(item, updates.a), updates => updates);
  const changed = await check();
  assert.equal(changed.isValid, false);
  assert.match(changed.message, /₹50.*₹60/);
  assert.equal(item.price, 60);
  assert.equal(item.discount, 40);
  assert.equal((await check()).isValid, true);
  variant.maxorderquantity = 1;
  assert.equal((await check()).isValid, false);
  variant.maxorderquantity = 10;
  variant.stockquantity = 1;
  assert.equal((await check()).isValid, false);
  variant.stockquantity = 20;
  variant.isactive = 0;
  assert.equal((await check()).isValid, false);
});

test('a different provider amount never opens the payment sheet', async () => {
  const source = read('App_Utils/Services/RazorpayService.js').replace(/^import .*$/gm, '').replaceAll('export ', '');
  let opened = false;
  const pay = Function('API', 'require', source + ';return payWithRazorpay')({
    POST: async () => ({ amount: 14000, keyId: 'test', razorpayOrderId: 'test' })
  }, () => { opened = true; });
  for (const orderType of ['GROCERY','DK']) {
    await assert.rejects(pay({ orderType, orderId: 'test', expectedAmount: 120 }), /total changed/i);
  }
  assert.equal(opened, false);
});

test('Foodie keeps paise in mixed carts and rounds tax once', () => {
  const src = read('App/Screens/DearKitchen/data/checkoutAdapter.js').replace(/^import .*$/gm, '').replaceAll('export ', '');
  const totals = Function('Config', src + ';return getDearKitchenOrderTotals')({
    DEAR_KITCHEN_DELIVERY_CHARGE: 20, DEAR_KITCHEN_TAX_PERCENTAGE: 5
  });
  const result = totals([{ source: 'dearkitchen', price: 33.33, orderquantity: 3 }, { price: 500, orderquantity: 1 }]);
  assert.equal(result.totalAmount, 124.99);
  assert.equal(result.itemTotal, 99.99);
  assert.equal(result.tax, 5);
});
