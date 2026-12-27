'use strict';
// Settings of the server. Secrets come from the .env file, never from the code.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* .env is optional */ }
process.env.TZ = process.env.TZ || 'Asia/Kolkata';
const PORT = Number(process.env.PORT || 3000);
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const PUBLIC = path.join(ROOT, 'public');
const IMG = path.join(DATA, 'img');
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const RZP = {
  id: process.env.RAZORPAY_KEY_ID || '',
  secret: process.env.RAZORPAY_KEY_SECRET || '',
  hook: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  base: process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com',
};
const OTP = { // login by SMS code, see src/services/otp.js
  provider: (process.env.OTP_PROVIDER || '').toLowerCase(),
  key: process.env.OTP_API_KEY || '',
  base: process.env.OTP_API_BASE || 'https://www.fast2sms.com',
  perDay: Number(process.env.OTP_PER_DAY || 200),
};
const HOLD_MS = 20 * 60e3; // unpaid online orders give their stock back after this
const DAY = 864e5;
fs.mkdirSync(IMG, { recursive: true });

module.exports = { ROOT, PORT, DATA, PUBLIC, IMG, TRUST_PROXY, RZP, OTP, HOLD_MS, DAY };
