
// routes/API/DEARBASKET/UserSignUp.js
const express = require('express');
const router = express.Router();
const { pool, poolConnect, sql } = require('../../config/db_dearbasket');

// POST /API/DEARBASKET/UserSignUp
router.post("/", async (req, res, next) => {
  try {
    const {
      fullname,
      dob,
      profile,
      address,
      mobile,
      usertype,
      username,
      password,
      rcu
    } = req.body && typeof req.body === 'object' ? req.body : {};

    const requiredFields = { fullname, mobile, usertype, username, password, rcu };
    const missingFields = Object.entries(requiredFields)
      .filter(([, value]) => typeof value !== 'string' || !value.trim())
      .map(([name]) => name);
    if (missingFields.length) {
      return res.status(400).json({
        message: `Missing required fields: ${missingFields.join(', ')}.`,
        fields: missingFields,
      });
    }

    if (typeof password !== "string" || !password.trim() || password.length < 6) {
      return res.status(400).json({
        Status: 0,
        Message: "Password must be at least 6 characters.",
        Response: [],
        ResponseCode: "400",
      });
    }

    await poolConnect;
    const request = pool.request();

    // Inputs
    request.input("fullname", sql.NVarChar(200), fullname);
    request.input("dob", sql.NVarChar(50), dob ?? null); // or keep null
    request.input("profile", sql.NVarChar(sql.MAX), usertype !== "USER" ? profile : null);
    request.input("address", sql.NVarChar(sql.MAX), usertype !== "USER" ? address : null);
    request.input("mobile", sql.NVarChar(20), mobile);
    request.input("usertype", sql.NVarChar(50), usertype);
    request.input("username", sql.NVarChar(200), username);
    request.input("password", sql.NVarChar(200), password);
    request.input("rcu", sql.NVarChar(200), rcu);

    // Outputs
    request.output("userid", sql.NVarChar(50));      // ✅ NEW
    request.output("sts", sql.Int);
    request.output("msg", sql.NVarChar(500));

    const result = await request.execute("sp_insertuser_new");

    const sts = result.output.sts;
    const msg = result.output.msg;
    const userid = result.output.userid;

    res.json({
      Status: sts,
      Message: msg,
      UserId: userid,           // ✅ NEW
      Response: [],
      ResponseCode: "200",
      RequestReceived: { fullname, dob, profile, address, mobile, usertype, username, rcu }
    });
  } catch (err) {
    next(err);
  }
});

// Create the kitchen partner account and kitchen row as one unit.  Keep this
// separate from the legacy signup endpoint so existing partner/customer signup
// behavior is unchanged.
router.post('/PartnerKitchen', async (req, res, next) => {
  let transaction;
  try {
    const {
      fullname, dob, profile, address, mobile, username, password, rcu,
      city, state, pincode, kitchenname, cookgender,
    } = req.body && typeof req.body === 'object' ? req.body : {};

    if (!fullname || !mobile || !username || !password || !rcu || !address ||
        !city || !state || !pincode || !kitchenname) {
      return res.status(400).json({ message: 'Partner and kitchen details are required.' });
    }
    if (typeof password !== 'string' || password.trim().length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    await poolConnect;
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const signupResult = await new sql.Request(transaction)
      .input('fullname', sql.NVarChar(200), fullname)
      .input('dob', sql.NVarChar(50), dob ?? null)
      .input('profile', sql.NVarChar(sql.MAX), profile ?? 'No File Uploaded')
      .input('address', sql.NVarChar(sql.MAX), address)
      .input('mobile', sql.NVarChar(20), mobile)
      .input('usertype', sql.NVarChar(50), 'kitchenpartner')
      .input('username', sql.NVarChar(200), username)
      .input('password', sql.NVarChar(200), password)
      .input('rcu', sql.NVarChar(200), rcu)
      .output('userid', sql.NVarChar(50))
      .output('sts', sql.Int)
      .output('msg', sql.NVarChar(500))
      .execute('sp_insertuser_new');

    const partnerUserId = signupResult.output.userid;
    if (Number(signupResult.output.sts) === 0 || !partnerUserId) {
      await transaction.rollback();
      return res.status(409).json({
        message: signupResult.output.msg || 'Partner account could not be created.',
      });
    }

    const kitchenResult = await new sql.Request(transaction)
      .input('partneruserid', sql.VarChar, partnerUserId)
      .input('kitchenname', sql.NVarChar(100), kitchenname)
      .input('cookgender', sql.VarChar(36), cookgender || null)
      .input('address', sql.NVarChar(200), address)
      .input('city', sql.NVarChar(100), city)
      .input('state', sql.NVarChar(100), state)
      .input('pincode', sql.NVarChar(10), pincode)
      .input('rcu', sql.VarChar(100), rcu)
      .query(`
        INSERT INTO tbl_dk_kitchens
          (kitchenid, partneruserid, kitchenname, description, cuisinetype,
           cookgender, fssainumber, profileimage, coverimage, address, city,
           state, pincode, latitude, longitude, isactive, isapproved,
           ishalal, ispureveg, isopen, allowprebooking, payoutaccountname,
           payoutgpaynumber, payoutbankname, payoutaccountnumber, payoutifsc,
           rcu, rcm)
        OUTPUT INSERTED.*
        VALUES
          (NEWID(), @partneruserid, @kitchenname, '', '', @cookgender, '', '', '',
           @address, @city, @state, @pincode, '', '', 1, 1, 0, 0, 0, 0, '', '',
           '', '', '', @rcu, CONVERT(datetime, SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30')));
      `);

    await transaction.commit();
    return res.status(201).json({
      Status: true,
      Message: 'Kitchen partner and kitchen created successfully',
      UserId: partnerUserId,
      Response: kitchenResult.recordset,
    });
  } catch (err) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* preserve original error */ }
    }
    return next(err);
  }
});



router.post('/bak', async (req, res, next) => {
  try {
    const {
      fullname,
      dob,
      profile,
      address,
      mobile,
      usertype,
      username,
      password,
      rcu
    } = req.body && typeof req.body === 'object' ? req.body : {};

    // require all nine inputs
    if (
      !fullname ||
      //   !dob ||
      //   !profile ||
      //   !address ||
      !mobile ||
      !usertype ||
      !username ||
      !password ||
      !rcu
    ) {
      return res.status(400).json({
        message: 'Missing required fields. Please provide fullname, mobile, usertype, username, password, and rcu.',
      });
    }

    await poolConnect;
    const request = pool.request();

    // input parameters
    // request.input('dob', sql.Date, usertype !== "USER" ? dob : null);
    request.input('dob', sql.Date,  null);
    request.input('profile', sql.NVarChar, usertype !== "USER" ? profile : null);
    request.input('address', sql.NVarChar, usertype !== "USER" ? address : null);
    request.input('fullname', sql.NVarChar, fullname);
    request.input('mobile', sql.NVarChar, mobile);
    request.input('usertype', sql.NVarChar, usertype);
    request.input('username', sql.NVarChar, username);
    request.input('password', sql.NVarChar, password);
    request.input('rcu', sql.NVarChar, rcu);

    // output parameters
    request.output('sts', sql.Int);
    request.output('msg', sql.NVarChar(500));

    // execute the stored procedure
    const result = await request.execute('sp_insertuser');

    // grab result‐set and output values
    const responseTable = result.recordset;
    const sts = result.output.sts;
    const msg = result.output.msg;

    // send back the same envelope
    res.json({
      Status: sts,
      Message: msg,
      Response: [],
      ResponseCode: '200',
      RequestReceived: { fullname, dob, profile, address, mobile, usertype, username, rcu }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
