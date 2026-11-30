import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function DealerProfileScreen() {
  const router = useRouter();
  const { profile, updateProfile, logout } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [businessName, setBusinessName] = useState(profile?.businessName || '');
  const [contactPerson, setContactPerson] = useState(profile?.contactPerson || profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [businessAddress, setBusinessAddress] = useState(
    profile?.businessAddress?.fullAddress || profile?.address?.fullAddress || ''
  );
  const [gstin, setGstin] = useState(profile?.gstin || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile({
        businessName: businessName.trim(),
        name: contactPerson.trim(),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        businessAddress: { fullAddress: businessAddress.trim() },
        gstin: gstin.trim().toUpperCase(),
      });
      setIsEditing(false);
      Alert.alert('Profile Updated', 'Dealer business details updated successfully.');
    } catch (e) {
      console.error('Error saving dealer profile:', e);
      Alert.alert('Error', 'Failed to update business profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of Dealer Portal?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/welcome');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Dealer Business Profile</Text>
        <TouchableOpacity
          onPress={() => {
            if (isEditing) {
              setBusinessName(profile?.businessName || '');
              setContactPerson(profile?.contactPerson || profile?.name || '');
              setPhone(profile?.phone || '');
              setBusinessAddress(profile?.businessAddress?.fullAddress || '');
              setGstin(profile?.gstin || '');
            }
            setIsEditing(!isEditing);
          }}
          style={styles.editBtn}
        >
          <Text style={styles.editBtnText}>{isEditing ? 'Cancel' : 'Edit'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Business Hero Card */}
        <View style={[styles.profileCard, Shadows.sm]}>
          <View style={styles.avatarCircle}>
            <Ionicons name="business" size={36} color="#FFFFFF" />
          </View>
          <Text style={styles.businessTitle}>{profile?.businessName || 'Wholesale Partner'}</Text>
          <Text style={styles.repName}>Rep: {profile?.contactPerson || profile?.name}</Text>
          <Text style={styles.emailText}>{profile?.email}</Text>
          <View style={styles.badgeRow}>
            <Badge label="APPROVED WHOLESALE DEALER" variant="dealer" size="small" />
          </View>
        </View>

        {/* Business Details Form */}
        <View style={[styles.sectionCard, Shadows.sm]}>
          <Text style={styles.sectionHeader}>Commercial Credentials</Text>

          <Input
            label="Enterprise / Business Name"
            value={businessName}
            onChangeText={setBusinessName}
            editable={isEditing}
            leftIcon={<Ionicons name="business-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Authorized Contact Person"
            value={contactPerson}
            onChangeText={setContactPerson}
            editable={isEditing}
            leftIcon={<Ionicons name="person-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="GSTIN Identification"
            value={gstin}
            onChangeText={setGstin}
            editable={isEditing}
            autoCapitalize="characters"
            leftIcon={<Ionicons name="document-text-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Contact Phone Number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            editable={isEditing}
            leftIcon={<Ionicons name="call-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Registered Business / Warehouse Address"
            value={businessAddress}
            onChangeText={setBusinessAddress}
            multiline
            numberOfLines={3}
            editable={isEditing}
            leftIcon={<Ionicons name="location-outline" size={20} color={Colors.textSecondary} />}
          />

          {isEditing && (
            <Button
              title="Save Business Details"
              onPress={handleSave}
              loading={saving}
              variant="primary"
              size="medium"
              style={styles.saveBtn}
            />
          )}
        </View>

        {/* Quick Links */}
        <View style={[styles.sectionCard, Shadows.sm]}>
          <Text style={styles.sectionHeader}>Dealer Support & Alerts</Text>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/notifications')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIcon, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="notifications" size={20} color="#1E3A8A" />
              </View>
              <View>
                <Text style={styles.menuTitle}>B2B Notifications</Text>
                <Text style={styles.menuSubtitle}>Wholesale dispatch & stock alerts</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Sign out */}
        <Button
          title="Sign Out of Dealer Portal"
          onPress={handleLogout}
          variant="outline"
          size="large"
          style={styles.logoutBtn}
          icon={<Ionicons name="log-out-outline" size={20} color={Colors.primary} />}
        />

        <Text style={styles.versionText}>AquaPure Wholesale • v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  headerTitle: {
    ...Typography.h2,
    color: '#1E3A8A',
  },
  editBtn: {
    padding: Spacing.xs,
  },
  editBtnText: {
    ...Typography.bodyBold,
    color: '#1E3A8A',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    marginBottom: Spacing.lg,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1E3A8A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  businessTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  repName: {
    ...Typography.bodyMedium,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  emailText: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: 1,
  },
  badgeRow: {
    marginTop: Spacing.sm,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  saveBtn: {
    marginTop: Spacing.sm,
    backgroundColor: '#1E3A8A',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  menuSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  logoutBtn: {
    marginVertical: Spacing.md,
  },
  versionText: {
    ...Typography.tiny,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
