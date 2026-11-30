const { adminAuth, adminDb } = require('../config/firebaseAdmin');

/**
 * Verifies the Firebase ID token from Authorization: Bearer <token>
 * and loads the user's trusted role & approvalStatus from Firestore.
 */
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      return res.status(401).json({ error: 'Authentication token is empty' });
    }

    const decodedToken = await adminAuth.verifyIdToken(idToken);
    const uid = decodedToken.uid;

    const userSnap = await adminDb.collection('users').doc(uid).get();
    const profile = userSnap.exists ? userSnap.data() : null;

    req.user = {
      uid,
      email: decodedToken.email || profile?.email || '',
      role: profile?.role || 'customer',
      approvalStatus: profile?.approvalStatus || (profile?.role === 'dealer' ? 'pending' : 'approved'),
      profile,
    };

    next();
  } catch (err) {
    console.error('Auth middleware error:', err.message);
    return res.status(401).json({ error: 'Unauthorized: invalid or expired Firebase token' });
  }
}

module.exports = { requireAuth };
