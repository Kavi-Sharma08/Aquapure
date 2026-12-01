import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService } from '../services/authService';
import { pushNotificationService } from '../services/pushNotificationService';

const AuthContext = createContext(null);

const CACHED_PROFILE_KEY = '@aquapure_cached_profile';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize cached profile while Firebase Auth establishes connection
  useEffect(() => {
    let isMounted = true;

    async function loadCachedProfile() {
      try {
        const cached = await AsyncStorage.getItem(CACHED_PROFILE_KEY);
        if (cached && isMounted && !profile) {
          setProfile(JSON.parse(cached));
        }
      } catch (e) {
        console.warn('Could not read cached profile:', e);
      }
    }
    loadCachedProfile();

    const unsubscribe = authService.onAuthStateChanged(async firebaseUser => {
      if (!isMounted) return;

      if (firebaseUser) {
        setUser(firebaseUser);
        let userProfile = null;
        try {
          userProfile = await authService.getUserProfile(firebaseUser.uid);
        } catch (err) {
          console.warn('Error loading user profile:', err);
        }
        if (!userProfile) {
          userProfile = {
            uid: firebaseUser.uid,
            id: firebaseUser.uid,
            name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Customer',
            email: firebaseUser.email,
            role: 'customer',
            approvalStatus: 'approved',
          };
        }
        if (isMounted) {
          setProfile(userProfile);
          await AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(userProfile));
        }
      } else {
        setUser(null);
        setProfile(null);
        await AsyncStorage.removeItem(CACHED_PROFILE_KEY);
      }
      if (isMounted) {
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    setIsLoading(true);
    try {
      const { user: authedUser, profile: userProfile } = await authService.login(email, password);
      setUser(authedUser);
      setProfile(userProfile);
      if (userProfile) {
        await AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(userProfile));
      }
      return { user: authedUser, profile: userProfile };
    } finally {
      setIsLoading(false);
    }
  };

  const registerCustomer = async data => {
    setIsLoading(true);
    try {
      const { user: authedUser, profile: userProfile } = await authService.registerCustomer(data);
      setUser(authedUser);
      setProfile(userProfile);
      if (userProfile) {
        await AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(userProfile));
      }
      return { user: authedUser, profile: userProfile };
    } finally {
      setIsLoading(false);
    }
  };

  const registerDealer = async data => {
    setIsLoading(true);
    try {
      const { user: authedUser, profile: userProfile } = await authService.registerDealer(data);
      setUser(authedUser);
      setProfile(userProfile);
      if (userProfile) {
        await AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(userProfile));
      }
      return { user: authedUser, profile: userProfile };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      if (user?.uid) {
        await pushNotificationService.unregisterCurrentToken(user.uid);
      }
      await authService.logout();
      setUser(null);
      setProfile(null);
      await AsyncStorage.removeItem(CACHED_PROFILE_KEY);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (!user) return null;
    const refreshed = await authService.getUserProfile(user.uid);
    setProfile(refreshed);
    if (refreshed) {
      await AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(refreshed));
    }
    return refreshed;
  };

  const updateProfile = async updatedData => {
    if (!user) throw new Error('Not logged in');
    const newProfile = await authService.updateUserProfile(user.uid, updatedData);
    setProfile(newProfile);
    if (newProfile) {
      await AsyncStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(newProfile));
    }
    return newProfile;
  };

  const role = profile?.role || 'customer';
  const approvalStatus = profile?.approvalStatus || 'approved';
  const isApprovedDealer = role === 'dealer' && approvalStatus === 'approved';
  const isPendingDealer = role === 'dealer' && approvalStatus === 'pending';
  const isRejectedDealer = role === 'dealer' && approvalStatus === 'rejected';

  const value = {
    user,
    profile,
    isLoading,
    role,
    approvalStatus,
    isApprovedDealer,
    isPendingDealer,
    isRejectedDealer,
    login,
    registerCustomer,
    registerDealer,
    logout,
    refreshProfile,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
