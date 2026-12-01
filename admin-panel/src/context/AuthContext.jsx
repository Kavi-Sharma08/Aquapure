import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const verifyAdminProfile = useCallback(async firebaseUser => {
    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      return null;
    }

    const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
    if (!userSnap.exists()) {
      await signOut(auth);
      setUser(null);
      setProfile(null);
      throw new Error('User profile not found. Only authorized administrators can sign in.');
    }

    const userData = { id: userSnap.id, ...userSnap.data() };
    if (userData.role !== 'admin') {
      await signOut(auth);
      setUser(null);
      setProfile(null);
      throw new Error(
        `Access denied (${userData.role || 'user'} account). Only ADMIN accounts can access this panel.`
      );
    }

    setUser(firebaseUser);
    setProfile(userData);
    return userData;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async firebaseUser => {
      try {
        if (!firebaseUser) {
          setUser(null);
          setProfile(null);
        } else {
          await verifyAdminProfile(firebaseUser);
          setAuthError('');
        }
      } catch (err) {
        setAuthError(err.message || 'Authorization failed');
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [verifyAdminProfile]);

  const login = async (email, password) => {
    setAuthError('');
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      const adminProfile = await verifyAdminProfile(cred.user);
      return adminProfile;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const logout = async () => {
    setAuthError('');
    await signOut(auth);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        setAuthError,
        isAdmin: Boolean(user && profile?.role === 'admin'),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
