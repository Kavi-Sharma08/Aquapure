import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import Header from '../../components/common/Header';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';

export default function RegisterDealerScreen() {
  const router = useRouter();
  const { registerDealer } = useAuth();

  const [businessName, setBusinessName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const errs = {};
    if (!businessName.trim()) errs.businessName = 'Business/Dealer name is required';
    if (!contactPerson.trim()) errs.contactPerson = 'Contact person name is required';
    if (!email.trim()) {
      errs.email = 'Business email is required';
    } else if (!/\S+@\S+\.\S+/.test(email.trim())) {
      errs.email = 'Please enter a valid email';
    }
    if (!phone.trim()) {
      errs.phone = 'Phone number is required';
    } else if (phone.trim().length < 10) {
      errs.phone = 'Please enter a valid 10-digit number';
    }
    if (!businessAddress.trim()) errs.businessAddress = 'Business address is required';
    if (!password) {
      errs.password = 'Password is required';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleRegister = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      await registerDealer({
        businessName,
        contactPerson,
        email,
        phone,
        businessAddress,
        gstin,
        password,
      });

      Alert.alert(
        'Dealer Application Submitted! 📋',
        'Thank you for registering as an AquaPure Dealer. Your application is currently pending admin review. You can check your status on the dashboard.',
        [{ text: 'View Status', onPress: () => router.replace('/dealer-pending') }]
      );
    } catch (err) {
      console.error('Dealer registration error:', err);
      if (err.code === 'auth/email-already-in-use') {
        Alert.alert(
          'Email Already Registered',
          'A dealer or user account with this email already exists. Would you like to log in instead?',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Go to Sign In', onPress: () => router.push('/(auth)/login') },
          ]
        );
        return;
      }
      let msg = 'Failed to submit dealer registration.';
      if (err.code === 'auth/weak-password') {
        msg = 'Password is too weak. Please use at least 6 characters.';
      }
      Alert.alert('Registration Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Dealer Partner Sign Up" showBack />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Information Notice */}
          <View style={styles.dealerNotice}>
            <Ionicons name="information-circle" size={24} color="#1E40AF" />
            <View style={styles.noticeTextCol}>
              <Text style={styles.noticeTitle}>Wholesale Partner Program</Text>
              <Text style={styles.noticeDesc}>
                Approved dealers get access to direct wholesale pricing, tiered bulk order
                discounts, and credit terms. Dealer accounts require administrative verification.
              </Text>
            </View>
          </View>

          <Input
            label="Business / Enterprise Name *"
            placeholder="e.g. Apex Water Solutions LLP"
            value={businessName}
            onChangeText={t => {
              setBusinessName(t);
              if (errors.businessName) setErrors({ ...errors, businessName: null });
            }}
            error={errors.businessName}
            leftIcon={<Ionicons name="business-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Contact Person Name *"
            placeholder="e.g. Rajesh Verma"
            value={contactPerson}
            onChangeText={t => {
              setContactPerson(t);
              if (errors.contactPerson) setErrors({ ...errors, contactPerson: null });
            }}
            error={errors.contactPerson}
            leftIcon={<Ionicons name="person-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Business Email Address *"
            placeholder="dealer@company.com"
            value={email}
            onChangeText={t => {
              setEmail(t);
              if (errors.email) setErrors({ ...errors, email: null });
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
            leftIcon={<Ionicons name="mail-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Business Phone Number *"
            placeholder="10-digit mobile or telephone"
            value={phone}
            onChangeText={t => {
              setPhone(t);
              if (errors.phone) setErrors({ ...errors, phone: null });
            }}
            keyboardType="phone-pad"
            error={errors.phone}
            leftIcon={<Ionicons name="call-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Business Address / Warehouse *"
            placeholder="Shop/Unit No., Commercial complex, City, Pin Code"
            value={businessAddress}
            onChangeText={t => {
              setBusinessAddress(t);
              if (errors.businessAddress) setErrors({ ...errors, businessAddress: null });
            }}
            multiline
            numberOfLines={3}
            error={errors.businessAddress}
            leftIcon={<Ionicons name="location-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="GSTIN (Optional)"
            placeholder="e.g. 27AAAAA0000A1Z5"
            value={gstin}
            onChangeText={setGstin}
            autoCapitalize="characters"
            helperText="Enter GSTIN for input tax credit invoices"
            leftIcon={<Ionicons name="document-text-outline" size={20} color={Colors.textSecondary} />}
          />

          <Input
            label="Password *"
            placeholder="At least 6 characters"
            value={password}
            onChangeText={t => {
              setPassword(t);
              if (errors.password) setErrors({ ...errors, password: null });
            }}
            secureTextEntry
            error={errors.password}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={Colors.textSecondary} />}
          />

          <Button
            title="Submit Dealer Application"
            onPress={handleRegister}
            loading={loading}
            variant="primary"
            size="large"
            style={styles.submitBtn}
          />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already registered? </Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
              <Text style={styles.loginLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  dealerNotice: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  noticeTextCol: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E3A8A',
  },
  noticeDesc: {
    fontSize: 12,
    color: '#1E40AF',
    marginTop: 2,
    lineHeight: 18,
  },
  submitBtn: {
    marginTop: Spacing.md,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  footerText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  loginLink: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
});
