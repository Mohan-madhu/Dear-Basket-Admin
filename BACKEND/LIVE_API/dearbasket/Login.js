// routes/API/DEARBASKET/Login.js
const express = require('express');
const router = express.Router();
const { pool, poolConnect, sql } = require('../../config/db_dearbasket');

// POST /API/DEARBASKET/Login
router.post('/', async (req, res, next) => {
  try {
    const { username, password } = req.body && typeof req.body === 'object'
      ? req.body
      : {};

    // Missing credentials are a bad request, not an unsupported method.
    if (typeof username !== 'string' || !username.trim() ||
        typeof password !== 'string' || !password.trim()) {
      return res.status(400).json({
        message: 'Missing required fields. Please provide username and password.',
      });
    }

    await poolConnect;
    const request = pool.request();

    // input parameters
    request.input('username', sql.NVarChar, username);
    request.input('password', sql.NVarChar, password);

    // output parameters
    request.output('sts', sql.Int);
    request.output('msg', sql.NVarChar(500));

    // execute stored procedure
    const result = await request.execute('sp_login');

    // grab result‐set and outputs
    const responseTable = result.recordset || [];
    const safeResponse = responseTable.map(({ password, passwordhash, password_hash, ...account }) => account);
    const sts = result.output.sts;
    const msg = result.output.msg;

    // envelope
    res.json({
      Status:          sts,
      Message:         msg,
      Response:        safeResponse,
      ResponseCode:    '200',
      RequestReceived: { username }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
