// India has a fixed UTC+05:30 offset. Use UTC calendar operations after shifting
// so a phone in another time zone gets the same date as the booking API.
function firstMilkDate(now = Date.now()) {
    const ist = new Date(now + 330 * 60000);
    const beforeCutoff = ist.getUTCHours() * 60 + ist.getUTCMinutes() < 19 * 60 + 30;
    ist.setUTCDate(ist.getUTCDate() + (beforeCutoff ? 1 : 2));
    return ist.toISOString().slice(0, 10);
}

module.exports = { firstMilkDate };
