// Native Checkout can put a JSON provider response inside description. Keep
// provider details in PaymentError.cause; never display that response verbatim.
function checkoutErrorMessage(error) {
  const messages = [];
  const seen = new Set();
  function inspect(value, depth = 0) {
    if (value == null || depth > 4) return;
    if (typeof value === 'string') {
      const text = value.trim();
      if (/^[{\[]/.test(text)) {
        try { inspect(JSON.parse(text), depth + 1); } catch (_) { /* generic fallback */ }
      } else messages.push(text);
      return;
    }
    if (typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    for (const key of ['error', 'description', 'message', 'reason']) inspect(value[key], depth + 1);
  }
  inspect(error);
  // Native SDK cancellation code; also support structured provider reasons.
  // https://razorpay.com/docs/payments/payment-gateway/ios-integration/standard/integration-steps/
  if (Number(error?.code) === 2 || messages.some(text => /cancel(?:led|ed|lation)?|dismiss/i.test(text))) {
    return 'Payment cancelled.';
  }
  if (messages.some(text => /network|connection|offline|timed?\s*out|timeout/i.test(text))) {
    return 'Unable to complete checkout. Check your connection and My Orders before trying again.';
  }
  return 'Payment could not be completed. Check My Orders before trying again.';
}

module.exports = { checkoutErrorMessage };
