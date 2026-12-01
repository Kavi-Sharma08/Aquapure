# AquaPure Notification System (FCM, EmailJS, TextBee SMS, In-App)

## Architecture Overview

All external notification credentials (Firebase Admin SDK, EmailJS keys, TextBee API key & device ID) live **exclusively on `payment-backend/`** — never inside `mobile-app/` or `admin-panel/`.

1. **In-App Notifications (`notifications` Firestore collection):**
   - Real-time listener in `mobile-app/src/app/notifications/index.js` (`onSnapshot`).
   - Supports read/unread status, **Mark as Read**, **Mark All Read** (`writeBatch`), and tap navigation to Orders, Services, or Dealer screens.
2. **Push Notifications — Firebase Cloud Messaging (FCM):**
   - Mobile app registers native FCM device tokens via `expo-notifications` (`getDevicePushTokenAsync()`) and stores them in `users/{uid}.fcmTokens`.
   - Backend (`fcmService.js`) sends high-priority multicast messages via `firebase-admin/messaging` and automatically prunes invalid/expired tokens.
3. **Email Notifications — EmailJS REST API:**
   - Backend (`emailService.js`) sends transactional emails for `welcome`, `order_confirmation`, `payment_confirmation`, `dealer_status`, `service_booking`, and `order_status`.
4. **SMS Notifications — TextBee Android Gateway:**
   - Backend (`smsService.js`) sends SMS via `https://api.textbee.dev/api/v1/gateway/devices/:deviceId/send-sms`.
   - **Important Requirements & Charges:** TextBee routes SMS through your own Android phone running the TextBee Gateway app with an active SIM card. Standard carrier/operator SMS charges or plan limits apply.
5. **Duplicate Prevention (`notificationLogs`):**
   - `notificationDispatcher.js` claims `(eventKey, channel)` in a Firestore transaction before sending, preventing duplicate emails, SMS, or push alerts on retries.
   - Channel failures never throw or break checkout, Razorpay verification, or service booking.

---

## Environment Configuration

### `payment-backend/.env`
Copy `payment-backend/.env.example` and configure:
- **EmailJS:** `EMAILJS_SERVICE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`, `EMAILJS_TEMPLATE_DEFAULT` (and optional per-event template IDs).
- **TextBee:** `TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID`.

### `admin-panel/.env`
Set `VITE_PAYMENT_API_URL` (e.g. `http://localhost:5000` locally, or your deployed HTTPS backend URL in production) so Admin Panel actions (order status, dealer approval, service updates) also trigger Push, Email, and SMS.

---

## Android Native Build Requirements for FCM

- **Expo Go Limitation:** Starting with Expo SDK 53+, remote push notifications (FCM) are **not supported in Expo Go**.
- To test real FCM push notifications on Android, build a **Development Build** or **APK** using `google-services.json` (already referenced in `mobile-app/app.json`):
  ```bash
  cd mobile-app
  npx expo run:android
  # or via EAS Build:
  npx eas build --platform android --profile preview
  ```

---

## Running Tests

```bash
cd payment-backend
node test-notifications-flow.js
```
