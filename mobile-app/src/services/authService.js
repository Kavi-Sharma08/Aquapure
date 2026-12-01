import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { notificationService } from './notificationService';

export const authService = {
  // Sign in existing user
  async login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    let userDoc = null;
    try {
      userDoc = await this.getUserProfile(cred.user.uid);
    } catch (e) {
      console.warn('Could not read user profile from Firestore:', e.message);
    }

    // Fallback profile if Firestore is not yet configured or permission is pending
    if (!userDoc) {
      userDoc = {
        uid: cred.user.uid,
        id: cred.user.uid,
        name: cred.user.displayName || email.split('@')[0],
        email: email.trim().toLowerCase(),
        role: 'customer',
        approvalStatus: 'approved',
      };
    }
    return { user: cred.user, profile: userDoc };
  },

  // Register a retail customer
  async registerCustomer({ fullName, email, phone, password, address }) {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const uid = cred.user.uid;

    const profileData = {
      uid,
      id: uid,
      name: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : '',
      role: 'customer',
      approvalStatus: 'approved',
      address: {
        fullAddress: typeof address === 'string' ? address.trim() : '',
        ...(typeof address === 'object' ? address : {}),
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', uid), profileData);
    } catch (e) {
      console.warn('Firestore setDoc profile warning:', e.message);
    }
    notificationService.triggerServerNotification({ eventType: 'welcome' }).catch(() => {});
    return { user: cred.user, profile: profileData };
  },

  // Register a wholesale dealer (requires admin approval)
  async registerDealer({
    businessName,
    contactPerson,
    email,
    phone,
    businessAddress,
    gstin,
    password,
  }) {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const uid = cred.user.uid;

    const profileData = {
      uid,
      id: uid,
      name: contactPerson.trim(),
      businessName: businessName.trim(),
      contactPerson: contactPerson.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : '',
      role: 'dealer',
      approvalStatus: 'pending', // Pending admin approval
      businessAddress: {
        fullAddress: typeof businessAddress === 'string' ? businessAddress.trim() : '',
        ...(typeof businessAddress === 'object' ? businessAddress : {}),
      },
      gstin: gstin ? gstin.trim().toUpperCase() : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', uid), profileData);
      await setDoc(doc(db, 'dealerApplications', uid), {
        userId: uid,
        businessName: businessName.trim(),
        contactPerson: contactPerson.trim(),
        email: email.trim().toLowerCase(),
        phone: phone ? phone.trim() : '',
        businessAddress: profileData.businessAddress,
        gstin: gstin ? gstin.trim().toUpperCase() : '',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      console.warn('Firestore setDoc dealer warning:', e.message);
    }

    return { user: cred.user, profile: profileData };
  },

  // Send password reset email
  async resetPassword(email) {
    return await sendPasswordResetEmail(auth, email.trim());
  },

  // Sign out
  async logout() {
    return await signOut(auth);
  },

  // Fetch user profile from Firestore
  async getUserProfile(uid) {
    if (!uid) return null;
    try {
      const userDocRef = doc(db, 'users', uid);
      const snap = await getDoc(userDocRef);
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() };
      }
    } catch (e) {
      console.warn('getUserProfile error:', e.message);
    }
    return null;
  },

  // Update customer or dealer profile details (safe fields only)
  async updateUserProfile(uid, data) {
    if (!uid) throw new Error('User ID required');
    const userDocRef = doc(db, 'users', uid);

    const { role, approvalStatus, uid: _id, ...safeData } = data;

    const payload = {
      ...safeData,
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(userDocRef, payload);
    } catch (e) {
      console.warn('updateUserProfile warning:', e.message);
    }
    return await this.getUserProfile(uid);
  },

  // Listen to auth state changes
  onAuthStateChanged(callback) {
    return onAuthStateChanged(auth, callback);
  },
};
