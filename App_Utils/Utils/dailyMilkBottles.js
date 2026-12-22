const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

// Daily Milk is packed in 1L and 0.5L bottles. Quantities are stored in
// litres, so convert to half-litre units before splitting the bottle count.
export const getBottleCounts = (litres) => {
  const halfLitreUnits = Math.max(0, Math.round(toNumber(litres) * 2));
  return {
    full: Math.floor(halfLitreUnits / 2),
    half: halfLitreUnits % 2,
    total: Math.ceil(halfLitreUnits / 2),
  };
};

export const getBottleLabel = (litres) => {
  const { full, half } = getBottleCounts(litres);
  const parts = [];
  if (full) parts.push(`${full} × 1L`);
  if (half) parts.push(`${half} × ½L`);
  return parts.length ? parts.join(' + ') : '0 bottles';
};
