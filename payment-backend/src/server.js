require('dotenv').config();
const express = require('express');
const cors = require('cors');
const paymentRoutes = require('./routes/payments');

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
  });
});

app.use('/api/payments', paymentRoutes);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`AquaPure Payment Backend listening on http://0.0.0.0:${PORT}`);
});
