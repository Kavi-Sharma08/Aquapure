# AquaPure Admin Panel

Web administration dashboard for the **AquaPure** water purifier e-commerce & service platform, built with React, Vite, Tailwind CSS, Recharts, Lucide React, Firebase Authentication, and Cloud Firestore.

## Admin Login Credentials (Demo / Review)

Use the following administrator credentials to sign in to the Admin Panel:

- **Email:** `home210f9@gmail.com`
- **Password:** `admin@123`

## Features

- **Admin Authentication & RBAC:** Firebase Email/Password sign-in with strict Firestore `role === 'admin'` verification; customer and dealer accounts are rejected.
- **Live Dashboard:** Real-time Firestore KPIs and Recharts visualizations (monthly revenue, orders by status, customer vs. dealer sales comparison, top-selling products, recent orders, and recent service requests).
- **Product Management:** Full CRUD, retail/offer/wholesale pricing, stock & MOQ, category filtering, active/disabled toggle, and image URL or Firebase Storage upload.
- **Order Management:** Search/filter retail & wholesale orders, inspect Razorpay & COD payment metadata, and update fulfillment statuses without modifying payment verification records.
- **Dealer Management:** Review pending/approved/rejected wholesale dealers and approve/reject applications atomically across `users` and `dealerApplications`.
- **Customers & Service Desk:** View customer order metrics, manage service bookings, and assign technicians.
- **Notifications & Settings:** View admin inbox notifications, send in-app Firestore notifications, and update admin profile details.

## Local Setup

1. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials (must match the mobile app's Firebase project):

   ```bash
   cp .env.example .env
   ```

2. Install dependencies and start the dev server:

   ```bash
   npm install
   npm run dev
   ```

## Bootstrapping the First Admin Account

Public signup as `admin` is blocked by both the frontend and Firestore Security Rules. To create or promote your initial administrator account:

1. Create a user in **Firebase Console → Authentication → Users** (or use an existing user UID).
2. Using **Firebase Admin SDK** (e.g., via `payment-backend` or Firebase Console Firestore UI), set their document in `users/{uid}`:

   ```json
   {
     "uid": "<USER_UID>",
     "name": "AquaPure Admin",
     "email": "admin@aquapure.com",
     "role": "admin",
     "approvalStatus": "approved"
   }
   ```

## Deploying to Vercel

1. Import the repository in Vercel and set **Root Directory** to `admin-panel`.
2. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
3. Add the 6 `VITE_FIREBASE_*` environment variables from `.env.example` in Vercel Project Settings.
4. `vercel.json` is already configured with SPA fallback rewrites (`/index.html`).
