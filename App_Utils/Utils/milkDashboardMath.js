const n = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const cancelledFlag = value => ![null, undefined, false, '', '0', 'false', 'null'].includes(
  typeof value === 'string' ? value.trim().toLowerCase() : value === 0 ? '0' : value);
const getRegularQty = row => row.adjustedquantity != null && row.adjustedquantity !== ''
  ? n(row.adjustedquantity) : n(row.regular_quantity ?? row.quantity);
const getExtraQty = row => n(row.extra_quantity ?? row.extra);
const getPregnancyQty = row => n(row.pregnancy_quantity);
const isCancelledRow = row => cancelledFlag(row.cancelled) || n(row.cancelled_quantity) > 0;
const getCancelledQty = row => isCancelledRow(row)
  ? (row.adjustedquantity != null ? getRegularQty(row) + getExtraQty(row) + getPregnancyQty(row)
    : n(row.cancelled_quantity) || getRegularQty(row) + getExtraQty(row) + getPregnancyQty(row)) : 0;
const getTotalQty = row => isCancelledRow(row) ? 0 : getRegularQty(row) + getExtraQty(row) + getPregnancyQty(row);
const getUnitPrice = row => {
  for (const value of [row.unitPrice, row.productprice]) {
    if (value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0) return Number(value);
  }
  const original = n(row.quantity ?? row.regular_quantity);
  return original > 0 ? n(row.amount) / original : 0;
};
const getEffectiveAmount = row => isCancelledRow(row) ? 0 : getUnitPrice(row) * (getRegularQty(row) + getExtraQty(row));
const getQtyByFilter = (row, filter) => filter === 'cancelled' ? getCancelledQty(row)
  : isCancelledRow(row) ? 0 : filter === 'daily' ? getRegularQty(row)
    : filter === 'extra' ? getExtraQty(row) : filter === 'pregnancy' ? getPregnancyQty(row) : getTotalQty(row);
const getAmountByFilter = (row, filter) => isCancelledRow(row) || ['pregnancy', 'cancelled'].includes(filter)
  ? 0 : filter === 'all' ? getEffectiveAmount(row) : getUnitPrice(row) * getQtyByFilter(row, filter);
function splitRowToEntries(row) {
  if (isCancelledRow(row)) return getCancelledQty(row) > 0
    ? [{ ...row, entryType: 'cancelled', displayQuantity: getCancelledQty(row), displayAmount: 0 }] : [];
  return [['daily', getRegularQty(row)], ['extra', getExtraQty(row)], ['pregnancy', getPregnancyQty(row)]]
    .filter(([, quantity]) => quantity > 0)
    .map(([entryType, displayQuantity]) => ({ ...row, entryType, displayQuantity,
      displayAmount: entryType === 'pregnancy' ? 0 : getUnitPrice(row) * displayQuantity }));
}
const sumDisplayLitres = (entries, filter) => entries.reduce((total, entry) =>
  total + (filter === 'all' && entry.entryType === 'cancelled' ? 0 : n(entry.displayQuantity)), 0);
module.exports = { getRegularQty, getExtraQty, getPregnancyQty, getCancelledQty, isCancelledRow,
  getTotalQty, getUnitPrice, getEffectiveAmount, getQtyByFilter, getAmountByFilter, splitRowToEntries, sumDisplayLitres };
