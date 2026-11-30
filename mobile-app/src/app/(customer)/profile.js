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

export default function CustomerProfileScreen() {
  const router = useRouter();
  const { profile, updateProfile, logout } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address?.fullAddress || profile?.address || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        address: { fullAddress: address.trim() },
      });
      setIsEditing(false);
      Alert.alert('Profile Updated', 'Your details have been saved successfully.');
    } catch (e) {
      console.error('Error saving profile:', e);
      Alert.alert('Error', 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of AquaPure?', [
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
        <Text style={styles.headerTitle}>My Profile</Text>
        <TouchableOpacity
          onPress={() => {
            if (isEditing) {
              setName(profile?.name || '');
              setPhone(profile?.phone || '');
              setAddress(profile?.address?.fullAddress || profile?.address || '');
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
        {/* User Card */}
        <View style={[styles.profileCard, Shadows.sm]}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarLetter}>
              {profile?.name?.charAt(0)?.toUpperCase() || 'U'}
            </Text>
          </View>
          <Text style={styles.profileName}>{profile?.name || 'Customer'}</Text>
          <Text style={styles.profileEmail}>{profile?.email}</Text>
          <View style={styles.roleBadgeContainer}>
            <Badge label="RETAIL CUSTOMER" variant="primary" size="small" />
          </View>
        </View>

        {/* Profile Information Form */}
        <View style={[styles.sectionCard, Shadows.sm]}>
          <Text style={styles.sectionHeader}>Personal & Delivery Details</Text>

          <Input
            label="Full Name"
            value={name}
            onChangeText={setName}
            editable={isEditing}
            leftIcon={<Ionicons name="person-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Phone Number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            editable={isEditing}
            leftIcon={<Ionicons name="call-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Email Address"
            value={profile?.email || ''}
            editable={false}
            helperText="Email address cannot be modified"
            leftIcon={<Ionicons name="mail-outline" size={20} color={Colors.textMuted} />}
          />

          <Input
            label="Delivery Address"
            value={address}
            onChangeText={setAddress}
            multiline
            numberOfLines={3}
            editable={isEditing}
            leftIcon={<Ionicons name="location-outline" size={20} color={Colors.textSecondary} />}
          />

          {isEditing && (
            <Button
              title="Save Changes"
              onPress={handleSave}
              loading={saving}
              variant="primary"
              size="medium"
              style={styles.saveBtn}
            />
          )}
        </View>

        {/* Quick App Shortcuts */}
        <View style={[styles.sectionCard, Shadows.sm]}>
          <Text style={styles.sectionHeader}>Customer Services</Text>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/services')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIcon, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="construct" size={20} color={Colors.primary} />
              </View>
              <View>
                <Text style={styles.menuTitle}>Book Technician Service</Text>
                <Text style={styles.menuSubtitle}>Purifier repair, filter replacement, testing</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/notifications')}
          >
            <View style={styles.menuLeft}>
              <View style={[styles.menuIcon, { backgroundColor: '#F0FDF4' }]}>
                <Ionicons name="notifications" size={20} color={Colors.success} />
              </View>
              <View>
                <Text style={styles.menuTitle}>Notifications</Text>
                <Text style={styles.menuSubtitle}>Order updates & maintenance reminders</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <Button
          title="Sign Out"
          onPress={handleLogout}
          variant="outline"
          size="large"
          style={styles.logoutBtn}
          icon={<Ionicons name="log-out-outline" size={20} color={Colors.primary} />}
        />

        <Text style={styles.versionText}>AquaPure Android App • v1.0.0</Text>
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
    borderBottomColor: Colors.borderLight,
  },
  headerTitle: {
    ...Typography.h2,
    color: Colors.text,
  },
  editBtn: {
    padding: Spacing.xs,
  },
  editBtnText: {
    ...Typography.bodyBold,
    color: Colors.primary,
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
    borderColor: Colors.borderLight,
    marginBottom: Spacing.lg,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  avatarLetter: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  profileName: {
    ...Typography.h3,
    color: Colors.text,
  },
  profileEmail: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  roleBadgeContainer: {
    marginTop: Spacing.sm,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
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
  menuDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.xs,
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
