# AquaPure

AquaPure is a water purifier e-commerce platform for retail customers and wholesale dealers, built with React Native (Expo), Firebase Authentication, Cloud Firestore, and a Node.js Razorpay payment backend.

## Project Structure

```text
AquaPure/
├── mobile-app/        # Expo React Native mobile app (Customer & Dealer)
├── payment-backend/   # Trusted Node.js + Express Razorpay verification server
└── admin-panel/       # Admin Panel (separate)
```

---

## Payment Backend (`payment-backend/`)

The payment backend handles Razorpay order creation, server-side price/stock/RBAC validation, HMAC-SHA256 payment signature verification, and Firestore order creation using the Firebase Admin SDK.

### Security Rules for Credentials
- **Never** commit `.env` files or Firebase service account JSON files to version control.
- **Never** expose `RAZORPAY_KEY_SECRET`, `FIREBASE_SERVICE_ACCOUNT_JSON`, or service account files to `mobile-app/` or `admin-panel/`.

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (defaults to `5000`) |
| `RAZORPAY_KEY_ID` | Yes | Razorpay Key ID (`rzp_test_...` for Test Mode) |
| `RAZORPAY_KEY_SECRET` | Yes | Razorpay Key Secret (server-only) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Production | Single-line JSON string of your Firebase service account key |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Local dev | Path to local `serviceAccountKey.json` (used if `FIREBASE_SERVICE_ACCOUNT_JSON` is not set) |

### Local Development Setup

1. Place your downloaded Firebase service account key at `mobile-app/scripts/serviceAccountKey.json` (or another gitignored path).
2. Create `payment-backend/.env` from `payment-backend/.env.example`:
   ```env
   PORT=5000
   RAZORPAY_KEY_ID=rzp_test_your_key_id
   RAZORPAY_KEY_SECRET=your_razorpay_test_secret
   FIREBASE_SERVICE_ACCOUNT_PATH=../mobile-app/scripts/serviceAccountKey.json
   ```
3. Install dependencies and start the server:
   ```bash
   cd payment-backend
   npm install
   npm start
   ```

### Production Environment Configuration

In production (Render, Railway, Fly.io, Cloud Run, etc.), do **not** upload a `serviceAccountKey.json` file. Instead, configure `FIREBASE_SERVICE_ACCOUNT_JSON` as a secret environment variable:

1. In Firebase Console → **Project Settings → Service accounts → Generate new private key**, download the JSON key.
2. Minify it into a single-line JSON string (keeping `\n` in `private_key`).
3. Set the environment variables in your hosting provider's dashboard:
   - `PORT=5000` (or provider-assigned port)
   - `RAZORPAY_KEY_ID=<your_razorpay_key_id>`
   - `RAZORPAY_KEY_SECRET=<your_razorpay_key_secret>`
   - `FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n","client_email":"..."}`

When `FIREBASE_SERVICE_ACCOUNT_JSON` is present, `payment-backend` prioritizes it automatically over `FIREBASE_SERVICE_ACCOUNT_PATH`. Missing or malformed credentials fail fast at startup with a descriptive error.
