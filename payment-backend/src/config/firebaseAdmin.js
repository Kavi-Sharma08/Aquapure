const path = require('path');
const fs = require('fs');
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

const REQUIRED_CREDENTIAL_FIELDS = ['project_id', 'client_email', 'private_key'];

function validateServiceAccount(credentials, sourceLabel) {
  if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) {
    throw new Error(
      `[Firebase Admin] Malformed credentials from ${sourceLabel}: expected a JSON object.`
    );
  }

  const missingFields = REQUIRED_CREDENTIAL_FIELDS.filter(
    field => typeof credentials[field] !== 'string' || !credentials[field].trim()
  );

  if (missingFields.length > 0) {
    throw new Error(
      `[Firebase Admin] Incomplete service account credentials from ${sourceLabel}. ` +
      `Missing required field(s): ${missingFields.join(', ')}.`
    );
  }

  // Normalize escaped newlines in private_key when provided via environment variables
  return {
    ...credentials,
    private_key: credentials.private_key.replace(/\\n/g, '\n'),
  };
}

function loadServiceAccount() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  // 1. Prioritize FIREBASE_SERVICE_ACCOUNT_JSON (recommended for production)
  if (rawJson && rawJson.trim()) {
    let parsed;
    try {
      parsed = JSON.parse(rawJson.trim());
    } catch (err) {
      throw new Error(
        `[Firebase Admin] Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON environment variable: ${err.message}. ` +
        'Ensure it contains a valid, single-line JSON service account string.'
      );
    }
    return validateServiceAccount(parsed, 'FIREBASE_SERVICE_ACCOUNT_JSON');
  }

  // 2. Fall back to FIREBASE_SERVICE_ACCOUNT_PATH for local development
  const configuredPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
  const targetPath = configuredPath || '../mobile-app/scripts/serviceAccountKey.json';
  const resolvedPath = path.isAbsolute(targetPath)
    ? targetPath
    : path.resolve(__dirname, '../../', targetPath);

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(
      `[Firebase Admin] Missing credentials. Service account file not found at: ${resolvedPath}\n` +
      'For local development, set FIREBASE_SERVICE_ACCOUNT_PATH in payment-backend/.env.\n' +
      'For production, set FIREBASE_SERVICE_ACCOUNT_JSON in your hosting environment.'
    );
  }

  let parsedFile;
  try {
    const fileContent = fs.readFileSync(resolvedPath, 'utf8');
    parsedFile = JSON.parse(fileContent);
  } catch (err) {
    throw new Error(
      `[Firebase Admin] Malformed service account JSON file at ${resolvedPath}: ${err.message}`
    );
  }

  return validateServiceAccount(parsedFile, `file (${resolvedPath})`);
}

if (!getApps().length) {
  const serviceAccount = loadServiceAccount();
  initializeApp({
    credential: cert(serviceAccount),
  });
}

const adminAuth = getAuth();
const adminDb = getFirestore();
const adminMessaging = getMessaging();

module.exports = {
  adminAuth,
  adminDb,
  adminMessaging,
  FieldValue,
};
