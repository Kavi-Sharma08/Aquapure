import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Colors, Spacing } from '../constants/theme';

export default function IndexScreen() {
  const { user, profile, isLoading, role, approvalStatus } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      router.replace('/(auth)/welcome');
      return;
    }

    if (role === 'dealer') {
      if (approvalStatus === 'approved') {
        router.replace('/(dealer)');
      } else {
        router.replace('/dealer-pending');
      }
    } else {
      router.replace('/(customer)');
    }
  }, [user, profile, isLoading, role, approvalStatus]);

  return (
    <View style={styles.container}>
      <View style={styles.brandBox}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoIcon}>💧</Text>
        </View>
        <Text style={styles.brandName}>AquaPure</Text>
        <Text style={styles.tagline}>Pure Water, Healthy Life</Text>
      </View>
      <LoadingSpinner message="Starting AquaPure..." />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  logoIcon: {
    fontSize: 40,
  },
  brandName: {
    fontSize: 26,
    color: Colors.primary,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textSecondary,
    marginTop: 4,
  },
});
