import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import Button from '../../components/common/Button';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Brand Header */}
        <View style={styles.heroSection}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoWater}>💧</Text>
          </View>
          <Text style={styles.appName}>AquaPure</Text>
          <Text style={styles.appTagline}>
            India's Trusted Water Purifier & Spare Parts Platform
          </Text>
        </View>

        {/* Feature Highlights Card */}
        <View style={[styles.featuresCard, Shadows.md]}>
          <View style={styles.featureItem}>
            <View style={styles.featureIconBox}>
              <Text style={styles.featureEmoji}>🛡️</Text>
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>100% Genuine Certified Parts</Text>
              <Text style={styles.featureDesc}>
                Original membranes, filters and high-grade RO components.
              </Text>
            </View>
          </View>

          <View style={styles.featureDivider} />

          <View style={styles.featureItem}>
            <View style={styles.featureIconBox}>
              <Text style={styles.featureEmoji}>🤝</Text>
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>Retail & Dealer Wholesale</Text>
              <Text style={styles.featureDesc}>
                Exclusive wholesale pricing & bulk ordering for verified dealers.
              </Text>
            </View>
          </View>

          <View style={styles.featureDivider} />

          <View style={styles.featureItem}>
            <View style={styles.featureIconBox}>
              <Text style={styles.featureEmoji}>🔧</Text>
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>Doorstep Service Booking</Text>
              <Text style={styles.featureDesc}>
                Quick technician booking for maintenance and installations.
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <Button
            title="Log In"
            onPress={() => router.push('/(auth)/login')}
            variant="primary"
            size="large"
            style={styles.mainButton}
          />

          <View style={styles.dividerRow}>
            <View style={styles.line} />
            <Text style={styles.orText}>New to AquaPure?</Text>
            <View style={styles.line} />
          </View>

          <View style={styles.registerRow}>
            <Button
              title="Customer Sign Up"
              onPress={() => router.push('/(auth)/register')}
              variant="outline"
              size="medium"
              style={styles.halfButton}
            />
            <Button
              title="Dealer Partner"
              onPress={() => router.push('/(auth)/register-dealer')}
              variant="secondary"
              size="medium"
              style={styles.halfButton}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    padding: Spacing.xl,
    justifyContent: 'space-between',
    minHeight: '100%',
  },
  heroSection: {
    alignItems: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  logoWater: {
    fontSize: 36,
  },
  appName: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  appTagline: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    maxWidth: 280,
  },
  featuresCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginVertical: Spacing.lg,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  featureIconBox: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  featureEmoji: {
    fontSize: 22,
  },
  featureTextCol: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  featureDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  featureDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.md,
  },
  actionsContainer: {
    marginTop: Spacing.md,
  },
  mainButton: {
    marginBottom: Spacing.md,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  orText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    paddingHorizontal: Spacing.md,
  },
  registerRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfButton: {
    flex: 1,
  },
});
