// Always charge the selling price. The percentage is a rounded display value.
function discountPercent(base, selling) {
  if (selling == null || String(selling).trim() === '') return 0;
  const original = Math.round(Number(base) * 100);
  const price = Math.round(Number(selling) * 100);
  if (!Number.isSafeInteger(original) || !Number.isSafeInteger(price) ||
      original <= 0 || price < 0 || price >= original) return 0;
  return Math.round((original - price) * 10000 / original) / 100;
}

function variantDiscount(variant) {
  return discountPercent(variant?.baseprice, variant?.sellingprice);
}

function cartPricing(item) {
  const pricePerItem = Number(item.price ?? item.sellingprice ?? item.baseprice);
  const quantity = Number(item.orderquantity);
  const original = Number(item.baseprice ?? pricePerItem);
  return {
    pricePerItem,
    discount: discountPercent(original, pricePerItem),
    totalPrice: Math.round(pricePerItem * 100) * quantity / 100,
    originalTotal: Math.round(original * 100) * quantity / 100,
  };
}

function cartItemName(item) {
  const text = value => typeof value === 'string' ? value.trim() : '';
  return text(item?.productname) || text(item?.name) || text(item?.variantname) || 'this item';
}

function formatRupees(value) {
  const amount = Number(value);
  const text = (Number.isFinite(amount) ? amount : 0).toFixed(2)
    .replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  return '\u20b9' + text;
}

module.exports = { discountPercent, variantDiscount, cartPricing, cartItemName, formatRupees };
