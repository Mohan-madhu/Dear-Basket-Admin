// Keep the identity across response loss, remounts and app restarts.
async function submitBooking(storage, api, uuid, input) {
  const key = 'PENDING_MILK_' + input.userid + '_' + input.renewal;
  const fingerprint = JSON.stringify([input.dailymilkregistrationid, input.productid,
    input.quantity, input.deliverytype, input.bookingstartdate, input.bookingenddate]);
  const prior = await storage.getData(key);
  const ids = prior?.fingerprint === fingerprint ? prior.ids : {transid:uuid(), bookingid:uuid()};
  await storage.storeRequired(key, {fingerprint, ids});
  const booking = {...input, ...ids};
  await api.POST('DailyMilkBooking', booking);
  await storage.removeData(key);
  return booking;
}
module.exports = {submitBooking};
