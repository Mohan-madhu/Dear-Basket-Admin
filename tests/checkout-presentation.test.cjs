const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { cartItemName, formatRupees } = require('../App_Utils/Utils/productPricing');
const { checkoutErrorMessage } = require('../App_Utils/Utils/paymentErrorMessage');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('the actual checkout summary displays rupees and preserves paise', () => {
  const screen = read('App/Screens/ViewCartScreen.js');
  const summary = screen.slice(screen.indexOf('{/* Section 2:'), screen.indexOf('{/* Delivery Options Section */}'));
  function textValues(total, fee, tax, percent) {
    return [...summary.matchAll(/<Text\b[^>]*>([\s\S]*?)<\/Text>/g)].map(match => {
      const body = match[1].trim();
      const start = body.indexOf('{'), end = body.lastIndexOf('}');
      if (start === -1) return body;
      const value = Function('total', 'authoritativeDeliveryCharge', 'authoritativeTax', 'taxpercentage', 'formatRupees', 'formatCurrency',
        'return (' + body.slice(start + 1, end) + ');')(total, fee, tax, percent, formatRupees, n => Number(n).toFixed(2).replace(/\.00$/, ''));
      return body.slice(0, start) + value + body.slice(end + 1);
    });
  }
  const displayed = textValues(99, 20, 0, 0);
  for (const amount of ['\u20b999', '\u20b920', '\u20b9119', '0% - \u20b90']) assert.ok(displayed.includes(amount), amount + ' missing from checkout');
  assert.ok(textValues(33.33, 0, 1.67, 5).includes('\u20b935'));
  assert.ok(textValues(33.33, 0, 1.67, 5).includes('FREE'));
});

test('actual cart confirmation names the item and removes that same item', () => {
  const source = read('App/Components/CartItems.js');
  const start = source.indexOf('const handleRemoveItem =');
  const end = source.indexOf('\n    };', start) + '\n    };'.length;
  let dialog, removed;
  const remove = Function('Alert', 'dispatch', 'removeFromCart', 'cartItemName', source.slice(start, end) + ';return handleRemoveItem;')(
    { alert: (...args) => { dialog = args; } }, value => { removed = value; }, item => item, cartItemName);
  for (const [item, expected] of [[{ productname: 'Test', variantname: 'Dvcc' }, 'Test'], [{ variantname: 'Dvcc' }, 'Dvcc'], [{}, 'this item']]) {
    remove(item);
    assert.equal(dialog[1], `Are you sure you want to remove ${expected} from your cart?`);
    dialog[2].find(button => button.text === 'Remove').onPress();
    assert.equal(removed, item);
  }
});

test('native cancellation JSON is normalized without calling payment verification', async () => {
  const source = read('App_Utils/Services/RazorpayService.js').replace(/^import .*$/gm, '').replaceAll('export ', '');
  const calls = [];
  const nativeError = { code: 2, description: JSON.stringify({ error: { code: 'BAD_REQUEST_ERROR', reason: 'payment_cancelled', description: 'Payment cancelled by user' } }) };
  const pay = Function('API', 'getUserFacingErrorMessage', 'checkoutErrorMessage', 'require', source + ';return payWithRazorpay;')({
    POST: async route => { calls.push(route); return { keyId: 'qa', amount: 11900, razorpayOrderId: 'qa-order' }; },
  }, error => error.message, checkoutErrorMessage, () => ({ open: async () => { throw nativeError; } }));
  await assert.rejects(pay({ orderType: 'GROCERY', orderId: 'qa', expectedAmount: 119 }), error =>
    error.stage === 'checkout' && error.message === 'Payment cancelled.' && error.cause === nativeError);
  assert.deepEqual(calls, ['Payment/create-order']);
});

test('milk deposit cancellation uses the same safe message and never verifies a cancelled checkout', async () => {
  const source = read('App_Utils/Services/RazorpayService.js').replace(/^import .*$/gm, '').replaceAll('export ', '');
  const calls = [];
  const nativeError = { code: 2, description: '{"error":{"reason":"payment_cancelled"}}' };
  const pay = Function('API', 'getUserFacingErrorMessage', 'checkoutErrorMessage', 'require', source + ';return payDailyMilkDeposit;')({
    POST: async route => { calls.push(route); return { depositId: 'qa-deposit', keyId: 'qa', amount: 19900, razorpayOrderId: 'qa-order' }; },
  }, error => error.message, checkoutErrorMessage, () => ({ open: async () => { throw nativeError; } }));
  await assert.rejects(pay({ registration: {}, userData: {} }), error =>
    error.stage === 'checkout' && error.message === 'Payment cancelled.' && error.cause === nativeError);
  assert.deepEqual(calls, ['Payment/dailymilk-deposit/create-order']);
});

test('unrecognized, malformed and network provider errors never expose raw payloads', () => {
  for (const error of [{ description: '{malformed' }, { description: '{"error":{"code":"BAD_REQUEST_ERROR","description":"provider internals"}}' }, {}]) {
    assert.equal(checkoutErrorMessage(error), 'Payment could not be completed. Check My Orders before trying again.');
  }
  assert.match(checkoutErrorMessage({ description: '{"error":{"description":"Network request failed"}}' }), /connection/);
  assert.equal(checkoutErrorMessage({ description: '{"error":{"reason":"payment_cancelled"}}' }), 'Payment cancelled.');
});
