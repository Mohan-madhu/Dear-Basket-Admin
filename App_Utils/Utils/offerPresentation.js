function offerIsActive(value) {
  return value === true || value === 1 || String(value).trim().toLowerCase() === 'true' || value === '1';
}
function formatOfferDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!match) return 'Date unavailable';
  const day = `${match[1]}-${match[2]}-${match[3]}`;
  const time = Date.parse(`${day}T12:00:00Z`);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10) !== day) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', { day:'numeric', month:'short', year:'numeric', timeZone:'UTC' }).format(new Date(time));
}
module.exports = { offerIsActive, formatOfferDate };
