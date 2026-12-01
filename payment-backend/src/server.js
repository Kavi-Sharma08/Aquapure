require('dotenv').config();
const express = require('express');
const cors = require('cors');
const paymentRoutes = require('./routes/payments');
const notificationRoutes = require('./routes/notifications');
const { isEmailConfigured } = require('./services/emailService');
const { isSmsConfigured } = require('./services/smsService');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'aquapure-payment-backend',
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    mode: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test_') ? 'test' : 'unknown',
    notifications: {
      fcmConfigured: true,
      emailJsConfigured: isEmailConfigured('order_confirmation'),
      textBeeSmsConfigured: isSmsConfigured(),
    },
  });
});

app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`AquaPure Payment Backend listening on http://0.0.0.0:${PORT}`);
});
