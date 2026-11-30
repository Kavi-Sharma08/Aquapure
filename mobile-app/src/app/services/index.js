import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { serviceBookingService } from '../../services/serviceBookingService';
import Header from '../../components/common/Header';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function ServiceBookingScreen() {
  const { user, profile } = useAuth();

  const [activeTab, setActiveTab] = useState('book'); // 'book' | 'history'
  const [customerName, setCustomerName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address?.fullAddress || profile?.address || '');
  const [selectedService, setSelectedService] = useState('regular_maintenance');
  const [preferredDate, setPreferredDate] = useState('Tomorrow');
  const [preferredTime, setPreferredTime] = useState('Morning (9 AM - 12 PM)');
  const [problemDescription, setProblemDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [myServices, setMyServices] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const TIME_SLOTS = [
    'Morning (9 AM - 12 PM)',
    'Afternoon (12 PM - 3 PM)',
    'Evening (3 PM - 7 PM)',
  ];

  const DATE_OPTIONS = ['Today (Urgent)', 'Tomorrow', 'In 2 Days', 'This Weekend'];

  const fetchHistory = async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const data = await serviceBookingService.getUserServices(user.uid);
      setMyServices(data);
    } catch (e) {
      console.error('Error fetching services:', e);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab]);

  const handleBookService = async () => {
    if (!customerName.trim() || !phone.trim() || !address.trim() || !selectedService) {
      Alert.alert('Required Fields', 'Please fill in name, phone, address, and select a service.');
      return;
    }

    setSubmitting(true);
    try {
      const selectedObj = serviceBookingService.SERVICE_TYPES.find(s => s.id === selectedService);
      const res = await serviceBookingService.createServiceRequest({
        userId: user?.uid,
        customerName,
        phone,
        address,
        serviceType: selectedObj?.label || selectedService,
        preferredDate,
        preferredTime,
        problemDescription,
      });

      Alert.alert(
        'Service Booked! 🔧',
        `Service request #${res.serviceRequestNumber} has been scheduled for ${preferredDate} (${preferredTime}). A certified technician will call you shortly.`,
        [
          {
            text: 'View My Requests',
            onPress: () => setActiveTab('history'),
          },
        ]
      );
      setProblemDescription('');
    } catch (err) {
      console.error('Error booking service:', err);
      Alert.alert('Error', 'Failed to schedule service booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Water Purifier Service" showBack />

      {/* Tab Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'book' && styles.activeTabItem]}
          onPress={() => setActiveTab('book')}
        >
          <Text style={[styles.tabText, activeTab === 'book' && styles.activeTabText]}>
            Book Service
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'history' && styles.activeTabItem]}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.activeTabText]}>
            My Requests
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'book' ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Service Guarantee Banner */}
          <View style={styles.serviceBanner}>
            <Ionicons name="shield-checkmark" size={24} color="#1E40AF" />
            <View style={styles.serviceBannerText}>
              <Text style={styles.bannerTitle}>AquaPure Service Guarantee</Text>
              <Text style={styles.bannerDesc}>
                100% Genuine spare parts, certified RO technicians, transparent fixed labor rates.
              </Text>
            </View>
          </View>

          {/* Select Service Type */}
          <View style={[styles.card, Shadows.sm]}>
            <Text style={styles.cardTitle}>1. Select Service Type</Text>
            <View style={styles.servicesGrid}>
              {serviceBookingService.SERVICE_TYPES.map(svc => {
                const isSelected = selectedService === svc.id;
                return (
                  <TouchableOpacity
                    key={svc.id}
                    onPress={() => setSelectedService(svc.id)}
                    style={[styles.serviceOption, isSelected && styles.selectedServiceOption]}
                  >
                    <View style={styles.serviceOptionHeader}>
                      <Text style={[styles.serviceLabel, isSelected && styles.selectedServiceLabel]}>
                        {svc.label}
                      </Text>
                      {isSelected && (
                        <Ionicons name="checkmark-circle" size={18} color={Colors.primary} />
                      )}
                    </View>
                    <Text style={styles.servicePrice}>Standard Fee: ₹{svc.price}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Date & Time Slot */}
          <View style={[styles.card, Shadows.sm]}>
            <Text style={styles.cardTitle}>2. Preferred Date & Time</Text>

            <Text style={styles.subLabel}>Preferred Day</Text>
            <View style={styles.chipsRow}>
              {DATE_OPTIONS.map(day => (
                <TouchableOpacity
                  key={day}
                  onPress={() => setPreferredDate(day)}
                  style={[styles.chip, preferredDate === day && styles.activeChip]}
                >
                  <Text style={[styles.chipText, preferredDate === day && styles.activeChipText]}>
                    {day}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.subLabel, { marginTop: Spacing.md }]}>Preferred Time Slot</Text>
            <View style={styles.chipsCol}>
              {TIME_SLOTS.map(slot => (
                <TouchableOpacity
                  key={slot}
                  onPress={() => setPreferredTime(slot)}
                  style={[styles.slotCard, preferredTime === slot && styles.activeSlotCard]}
                >
                  <Ionicons
                    name={preferredTime === slot ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={preferredTime === slot ? Colors.primary : Colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.slotText,
                      preferredTime === slot && styles.activeSlotText,
                    ]}
                  >
                    {slot}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Contact & Location Details */}
          <View style={[styles.card, Shadows.sm]}>
            <Text style={styles.cardTitle}>3. Contact & Address</Text>

            <Input
              label="Contact Name *"
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Your full name"
            />

            <Input
              label="Phone Number *"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="10-digit mobile number"
            />

            <Input
              label="Service Address *"
              value={address}
              onChangeText={setAddress}
              multiline
              numberOfLines={3}
              placeholder="House/Flat No., Landmark, City, Pin Code"
            />

            <Input
              label="Problem Description (Optional)"
              value={problemDescription}
              onChangeText={setProblemDescription}
              multiline
              numberOfLines={2}
              placeholder="e.g. Water taste bad, slow flow, TDS high, leaking near inlet pipe..."
            />
          </View>

          <Button
            title="Confirm Service Request"
            onPress={handleBookService}
            loading={submitting}
            variant="primary"
            size="large"
            style={styles.bookBtn}
          />
        </ScrollView>
      ) : (
        <View style={styles.historyContainer}>
          {loadingHistory ? (
            <LoadingSpinner message="Loading service requests..." />
          ) : myServices.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Ionicons name="construct-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>No service requests booked</Text>
              <Text style={styles.emptyDesc}>
                You haven't requested any purifier service yet.
              </Text>
              <Button
                title="Book Service Now"
                onPress={() => setActiveTab('book')}
                variant="primary"
                style={styles.bookNowBtn}
              />
            </View>
          ) : (
            <FlatList
              data={myServices}
              keyExtractor={item => item.id}
              contentContainerStyle={styles.historyList}
              renderItem={({ item }) => (
                <View style={[styles.requestCard, Shadows.sm]}>
                  <View style={styles.requestHeader}>
                    <View>
                      <Text style={styles.requestNum}>{item.serviceRequestNumber || '#SR'}</Text>
                      <Text style={styles.serviceType}>{item.serviceType}</Text>
                    </View>
                    <Badge
                      label={item.status || 'PENDING'}
                      variant={item.status === 'completed' ? 'success' : 'warning'}
                      size="small"
                    />
                  </View>

                  <View style={styles.requestDivider} />

                  <View style={styles.requestDetailRow}>
                    <Ionicons name="calendar-outline" size={16} color={Colors.textSecondary} />
                    <Text style={styles.requestDetailText}>
                      {item.preferredDate} • {item.preferredTime}
                    </Text>
                  </View>

                  <View style={styles.requestDetailRow}>
                    <Ionicons name="location-outline" size={16} color={Colors.textSecondary} />
                    <Text style={styles.requestDetailText} numberOfLines={2}>
                      {item.address}
                    </Text>
                  </View>

                  {item.problemDescription ? (
                    <View style={styles.problemBox}>
                      <Text style={styles.problemLabel}>Note:</Text>
                      <Text style={styles.problemText}>{item.problemDescription}</Text>
                    </View>
                  ) : null}
                </View>
              )}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  tabItem: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabItem: {
    borderBottomColor: Colors.primary,
  },
  tabText: {
    ...Typography.bodyBold,
    color: Colors.textSecondary,
  },
  activeTabText: {
    color: Colors.primary,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  serviceBanner: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  serviceBannerText: {
    flex: 1,
  },
  bannerTitle: {
    ...Typography.bodyBold,
    color: '#1E3A8A',
  },
  bannerDesc: {
    ...Typography.caption,
    color: '#1E40AF',
    marginTop: 2,
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: Spacing.lg,
  },
  cardTitle: {
    ...Typography.h4,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  servicesGrid: {
    gap: Spacing.sm,
  },
  serviceOption: {
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: '#FAFDFE',
  },
  selectedServiceOption: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  serviceOptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serviceLabel: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  selectedServiceLabel: {
    color: Colors.primary,
  },
  servicePrice: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  subLabel: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  activeChip: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  activeChipText: {
    color: '#FFFFFF',
  },
  chipsCol: {
    gap: Spacing.xs,
  },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
  },
  activeSlotCard: {
    borderColor: Colors.primary,
    backgroundColor: '#FAFDFE',
  },
  slotText: {
    ...Typography.body,
    color: Colors.text,
  },
  activeSlotText: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
  bookBtn: {
    marginVertical: Spacing.md,
  },
  historyContainer: {
    flex: 1,
  },
  historyList: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  emptyHistory: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  emptyTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginTop: Spacing.md,
  },
  emptyDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  bookNowBtn: {
    marginTop: Spacing.lg,
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  requestNum: {
    ...Typography.bodyBold,
    color: Colors.primary,
  },
  serviceType: {
    ...Typography.bodyMedium,
    color: Colors.text,
    marginTop: 2,
  },
  requestDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.sm,
  },
  requestDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  requestDetailText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flex: 1,
  },
  problemBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
  },
  problemLabel: {
    ...Typography.tiny,
    color: Colors.textMuted,
  },
  problemText: {
    ...Typography.caption,
    color: Colors.text,
  },
});
