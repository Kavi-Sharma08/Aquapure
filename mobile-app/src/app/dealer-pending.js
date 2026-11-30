import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import Button from '../components/common/Button';
import { Colors, Spacing, BorderRadius, Shadows } from '../constants/theme';

export default function DealerPendingScreen() {
  const router = useRouter();
  const { profile, approvalStatus, refreshProfile, logout } = useAuth();
  const [checking, setChecking] = useState(false);

  const isPending = approvalStatus === 'pending';
  const isRejected = approvalStatus === 'rejected';

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      const refreshed = await refreshProfile();
      if (refreshed?.approvalStatus === 'approved') {
        Alert.alert('Congratulations! 🎉', 'Your dealer application has been approved!', [
          { text: 'Go to Dealer Dashboard', onPress: () => router.replace('/(dealer)') },
        ]);
      } else if (refreshed?.approvalStatus === 'rejected') {
        Alert.alert('Application Status', 'Your application is currently marked as rejected.');
      } else {
        Alert.alert(
          'Still Under Review',
          'Your dealer application is currently under review by our operations team. We typically review applications within 24-48 business hours.'
        );
      }
    } catch (e) {
      console.error('Error refreshing status:', e);
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Status Illustration */}
        <View
          style={[
            styles.iconCircle,
            isRejected ? styles.iconCircleRejected : styles.iconCirclePending,
          ]}
        >
          <Ionicons
            name={isRejected ? 'close-circle-outline' : 'time-outline'}
            size={56}
            color={isRejected ? Colors.danger : Colors.warning}
          />
        </View>

        {/* Status Title */}
        <Text style={styles.title}>
          {isRejected ? 'Dealer Application Rejected' : 'Application Under Review'}
        </Text>

        {/* Business summary card */}
        <View style={[styles.card, Shadows.sm]}>
          <Text style={styles.cardHeader}>Application Summary</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Business Name:</Text>
            <Text style={styles.infoValue}>{profile?.businessName || '-'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Contact Person:</Text>
            <Text style={styles.infoValue}>{profile?.contactPerson || profile?.name || '-'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email:</Text>
            <Text style={styles.infoValue}>{profile?.email || '-'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Status:</Text>
            <Text
              style={[
                styles.statusBadgeText,
                isRejected ? styles.statusRejected : styles.statusPending,
              ]}
            >
              {isRejected ? 'REJECTED' : 'PENDING APPROVAL'}
            </Text>
          </View>
        </View>

        {/* Guidance message */}
        <Text style={styles.desc}>
          {isRejected
            ? 'We regret to inform you that your dealer application does not meet our current wholesale onboarding criteria. For inquiries or appeals, please contact dealer-support@aquapure.com.'
            : 'AquaPure verifies wholesale dealers to prevent unauthorized commercial distribution. You will receive wholesale catalog access as soon as your account is approved.'}
        </Text>

        {/* Action Buttons */}
        <View style={styles.actions}>
          {!isRejected && (
            <Button
              title="Check Approval Status"
              onPress={handleCheckStatus}
              loading={checking}
              variant="primary"
              size="large"
              style={styles.actionBtn}
            />
          )}

          <Button
            title="Sign Out"
            onPress={handleLogout}
            variant="outline"
            size="medium"
            style={styles.actionBtn}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  iconCirclePending: {
    backgroundColor: Colors.warningLight,
  },
  iconCircleRejected: {
    backgroundColor: Colors.dangerLight,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 28,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  card: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  cardHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusPending: {
    backgroundColor: '#FEF3C7',
    color: '#B45309',
  },
  statusRejected: {
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
  },
  desc: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
  },
  actionBtn: {
    width: '100%',
  },
});
