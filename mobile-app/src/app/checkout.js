import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { orderService } from '../services/orderService';
import { paymentService } from '../services/paymentService';
import { notificationService } from '../services/notificationService';
import RazorpayCheckoutModal from '../components/payment/RazorpayCheckoutModal';
import Header from '../components/common/Header';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../constants/theme';

export default function CheckoutScreen() {
  const router = useRouter();
  const { user, profile, role, isApprovedDealer } = useAuth();
  const { items, subtotal, deliveryCharges, totalAmount, clearCart } = useCart();

  const isDealer = isApprovedDealer;
  const initialAddress = isDealer
    ? (profile?.businessAddress?.fullAddress || '')
    : (profile?.address?.fullAddress || (typeof profile?.address === 'string' ? profile.address : ''));

  const [customerName, setCustomerName] = useState(
    isDealer ? (profile?.businessName || profile?.name || '') : (profile?.name || '')
  );
  const [email, setEmail] = useState(profile?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(initialAddress);
  const [paymentMethod, setPaymentMethod] = useState('RAZORPAY'); // 'RAZORPAY' | 'COD'
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [razorpayOrderConfig, setRazorpayOrderConfig] = useState(null);
  const [showRazorpayModal, setShowRazorpayModal] = useState(false);
  const [recoverableOrderId, setRecoverableOrderId] = useState(null);
  const verifyingRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    paymentService.getPendingOrderId().then(id => {
      if (mounted && id) {
        setRecoverableOrderId(id);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const navigateToOrders = () => {
    if (isDealer) {
      router.replace('/(dealer)/orders');
    } else {
      router.replace('/(customer)/orders');
    }
  };

  const handleCheckPreviousPayment = async () => {
    if (!recoverableOrderId) return;
    setVerifying(true);
    try {
      const statusRes = await paymentService.getPaymentStatus(recoverableOrderId);
      if (statusRes.status === 'paid' && statusRes.order) {
        await paymentService.clearPendingOrderId();
        setRecoverableOrderId(null);
        await clearCart();
        Alert.alert(
          'Payment Confirmed! 🎉',
          `Your previous payment was verified.\nOrder #${statusRes.order.orderNumber} for ₹${statusRes.order.totalAmount?.toLocaleString()} is confirmed.`,
          [{ text: 'View My Orders', onPress: navigateToOrders }]
        );
      } else {
        await paymentService.clearPendingOrderId();
        setRecoverableOrderId(null);
        Alert.alert(
          'No Completed Payment Found',
          'Your previous payment attempt was not completed. You can safely try again.'
        );
      }
    } catch (err) {
      Alert.alert('Status Check Failed', err.message || 'Could not reach payment server.');
    } finally {
      setVerifying(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (role === 'dealer' && !isApprovedDealer) {
      Alert.alert(
        'Dealer Approval Required',
        'Your dealer account must be approved by an administrator before placing wholesale orders.'
      );
      return;
    }

    if (!customerName.trim() || !phone.trim() || !deliveryAddress.trim()) {
      Alert.alert('Incomplete Details', 'Please provide contact name, phone, and delivery address.');
      return;
    }

    if (items.length === 0) {
      Alert.alert('Empty Cart', 'There are no items in your cart to checkout.');
      return;
    }

    if (paymentMethod === 'RAZORPAY') {
      await startRazorpayCheckout();
      return;
    }

    // Cash on Delivery flow
    setLoading(true);
    try {
      const order = await orderService.createOrder({
        userId: user?.uid,
        userRole: isDealer ? 'dealer' : 'customer',
        customerName: customerName.trim(),
        customerEmail: email.trim(),
        customerPhone: phone.trim(),
        items,
        deliveryAddress: { fullAddress: deliveryAddress.trim() },
        paymentMethod: 'COD',
        notes: isDealer ? `Wholesale Order from ${profile?.businessName || 'Dealer'}` : '',
      });

      await clearCart();

      // Trigger Push, Email, and SMS notifications without blocking checkout
      notificationService
        .triggerServerNotification({ eventType: 'order_confirmation', orderId: order.id })
        .catch(() => {});

      Alert.alert(
        'Order Placed Successfully! 🎉',
        `Your order #${order.orderNumber} for ₹${totalAmount.toLocaleString()} has been placed.\nPayment: Cash on Delivery`,
        [{ text: 'View My Orders', onPress: navigateToOrders }]
      );
    } catch (e) {
      console.error('Order creation error:', e);
      Alert.alert('Error', e.message || 'Failed to place order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const startRazorpayCheckout = async () => {
    setLoading(true);
    try {
      const orderConfig = await paymentService.createRazorpayOrder({
        items,
        deliveryAddress: { fullAddress: deliveryAddress.trim() },
        customerName: customerName.trim(),
        customerPhone: phone.trim(),
        customerEmail: email.trim(),
        notes: isDealer ? `Wholesale Order from ${profile?.businessName || 'Dealer'}` : '',
      });

      setRazorpayOrderConfig(orderConfig);
      setRecoverableOrderId(orderConfig.razorpayOrderId);
      setShowRazorpayModal(true);
    } catch (err) {
      console.error('Create Razorpay order error:', err);
      Alert.alert('Payment Initialization Failed', err.message || 'Unable to start Razorpay checkout.');
    } finally {
      setLoading(false);
    }
  };

  const handleRazorpaySuccess = async rzpResponse => {
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setShowRazorpayModal(false);
    setVerifying(true);
    try {
      const verifyResult = await paymentService.verifyRazorpayPayment({
        razorpay_order_id: rzpResponse.razorpay_order_id,
        razorpay_payment_id: rzpResponse.razorpay_payment_id,
        razorpay_signature: rzpResponse.razorpay_signature,
      });

      setRecoverableOrderId(null);
      setRazorpayOrderConfig(null);
      await clearCart();

      const confirmedOrder = verifyResult.order;
      Alert.alert(
        'Payment Successful! 🎉',
        `Order #${confirmedOrder?.orderNumber || ''} confirmed!\nAmount Paid: ₹${(
          confirmedOrder?.totalAmount ?? totalAmount
        ).toLocaleString('en-IN')}\nPayment ID: ${rzpResponse.razorpay_payment_id}`,
        [{ text: 'View My Orders', onPress: navigateToOrders }]
      );
    } catch (err) {
      console.error('Razorpay verification error:', err);
      Alert.alert(
        'Verification Issue',
        `${err.message || 'Could not verify payment right now.'}\n\nIf money was deducted, tap "Check" on the Pending Payment Verification banner instead of paying again.`
      );
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  };

  const handleRazorpayCancel = async () => {
    setShowRazorpayModal(false);
    const orderId = razorpayOrderConfig?.razorpayOrderId;
    setRazorpayOrderConfig(null);
    setRecoverableOrderId(null);
    if (orderId) {
      await paymentService.markPaymentFailed({
        razorpay_order_id: orderId,
        status: 'cancelled',
        reason: 'User cancelled Razorpay checkout',
      });
    }
    Alert.alert('Payment Cancelled', 'Your payment was cancelled. Your cart items are still saved.');
  };

  const handleRazorpayFailure = async error => {
    setShowRazorpayModal(false);
    const orderId = razorpayOrderConfig?.razorpayOrderId;
    const reason = error?.description || error?.reason || 'Payment failed in Razorpay checkout';
    setRazorpayOrderConfig(null);
    setRecoverableOrderId(null);
    if (orderId) {
      await paymentService.markPaymentFailed({
        razorpay_order_id: orderId,
        status: 'failed',
        reason,
      });
    }
    Alert.alert('Payment Failed', `${reason}\n\nNo paid order was created. You can try again.`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Checkout" showBack />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Recoverable Payment Banner */}
          {recoverableOrderId && !showRazorpayModal && (
            <View style={styles.recoveryBanner}>
              <Ionicons name="refresh-circle" size={22} color="#B45309" />
              <View style={styles.recoveryTextCol}>
                <Text style={styles.recoveryTitle}>Pending Payment Verification</Text>
                <Text style={styles.recoverySub}>
                  Interrupted during your last Razorpay attempt? Verify its status before paying again.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.recoveryBtn}
                onPress={handleCheckPreviousPayment}
                disabled={verifying}
              >
                <Text style={styles.recoveryBtnText}>Check</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Order Type Badge */}
          {isDealer && (
            <View style={styles.dealerNotice}>
              <Ionicons name="business" size={20} color="#1E3A8A" />
              <Text style={styles.dealerNoticeText}>
                Wholesale consignment billing for: <Text style={styles.bold}>{profile?.businessName}</Text>
              </Text>
            </View>
          )}

          {/* Delivery & Contact Information */}
          <View style={[styles.sectionCard, Shadows.sm]}>
            <Text style={styles.sectionTitle}>1. Delivery & Contact Details</Text>

            <Input
              label={isDealer ? 'Business / Contact Name *' : 'Recipient Name *'}
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Full name"
              leftIcon={<Ionicons name="person-outline" size={20} color={Colors.textSecondary} />}
            />

            <Input
              label="Contact Phone Number *"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="10-digit mobile number"
              leftIcon={<Ionicons name="call-outline" size={20} color={Colors.textSecondary} />}
            />

            <Input
              label={isDealer ? 'Warehouse / Dispatch Address *' : 'Delivery Address *'}
              value={deliveryAddress}
              onChangeText={setDeliveryAddress}
              multiline
              numberOfLines={3}
              placeholder="Complete street address, pincode"
              leftIcon={<Ionicons name="location-outline" size={20} color={Colors.textSecondary} />}
            />
          </View>

          {/* Payment Method Selection */}
          <View style={[styles.sectionCard, Shadows.sm]}>
            <Text style={styles.sectionTitle}>2. Payment Method</Text>

            {/* Razorpay Test Mode Option */}
            <TouchableOpacity
              style={[styles.paymentOption, paymentMethod === 'RAZORPAY' && styles.selectedPaymentOption]}
              onPress={() => setPaymentMethod('RAZORPAY')}
            >
              <View style={styles.radioCircle}>
                {paymentMethod === 'RAZORPAY' && <View style={styles.radioSelected} />}
              </View>
              <View style={styles.paymentInfoCol}>
                <Text style={styles.paymentName}>Razorpay (Test Mode)</Text>
                <Text style={styles.paymentDesc}>Cards, UPI, Netbanking & Wallets — verified by backend</Text>
              </View>
              <Ionicons name="card-outline" size={22} color={Colors.primary} />
            </TouchableOpacity>

            {/* COD Option */}
            <TouchableOpacity
              style={[styles.paymentOption, paymentMethod === 'COD' && styles.selectedPaymentOption]}
              onPress={() => setPaymentMethod('COD')}
            >
              <View style={styles.radioCircle}>
                {paymentMethod === 'COD' && <View style={styles.radioSelected} />}
              </View>
              <View style={styles.paymentInfoCol}>
                <Text style={styles.paymentName}>Cash on Delivery (COD)</Text>
                <Text style={styles.paymentDesc}>Pay in cash or UPI upon delivery at your doorstep</Text>
              </View>
              <Ionicons name="cash-outline" size={22} color={Colors.primary} />
            </TouchableOpacity>

            {/* Test Mode Notice */}
            <View style={styles.testModeNotice}>
              <Ionicons name="shield-checkmark-outline" size={16} color={Colors.primary} />
              <Text style={styles.testModeText}>
                Razorpay runs in Test Mode. Final prices & stock are verified securely on the AquaPure server.
              </Text>
            </View>
            <View style={styles.testModeNotice}>
              <Ionicons name="information-circle-outline" size={16} color="#D97706" />
              <Text style={[styles.testModeText, { color: '#92400E' }]}>
                {'Test card: 4111 1111 1111 1111 (any CVV/expiry)  •  UPI: success@razorpay  •  Do NOT use real UPI apps or wallets in Test Mode.'}
              </Text>
            </View>
          </View>

          {/* Order Summary */}
          <View style={[styles.sectionCard, Shadows.sm]}>
            <Text style={styles.sectionTitle}>3. Order Summary ({items.length} items)</Text>

            {items.map((it, idx) => {
              const unit = isDealer
                ? (it.wholesalePrice || it.retailPrice)
                : (it.discountPrice || it.retailPrice);
              return (
                <View key={idx} style={styles.summaryItemRow}>
                  <Text style={styles.summaryQty}>{it.quantity}x</Text>
                  <Text style={styles.summaryName} numberOfLines={1}>
                    {it.name}
                  </Text>
                  <Text style={styles.summaryTotal}>₹{(unit * it.quantity).toLocaleString()}</Text>
                </View>
              );
            })}

            <View style={styles.divider} />

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryVal}>₹{subtotal.toLocaleString()}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery Charges</Text>
              <Text style={deliveryCharges === 0 ? styles.freeGreen : styles.summaryVal}>
                {deliveryCharges === 0 ? 'FREE' : `₹${deliveryCharges}`}
              </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Payable</Text>
              <Text style={styles.totalVal}>₹{totalAmount.toLocaleString()}</Text>
            </View>
          </View>
        </ScrollView>

        {/* Verifying overlay */}
        {verifying && (
          <View style={styles.verifyingBar}>
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text style={styles.verifyingText}>Verifying payment signature with AquaPure server...</Text>
          </View>
        )}

        {/* Place Order / Pay Now Sticky Footer */}
        <View style={[styles.footer, Shadows.lg]}>
          <View>
            <Text style={styles.footerLabel}>Total Amount</Text>
            <Text style={styles.footerAmount}>₹{totalAmount.toLocaleString()}</Text>
          </View>
          <Button
            title={paymentMethod === 'RAZORPAY' ? 'Pay Now' : 'Place Order'}
            onPress={handlePlaceOrder}
            loading={loading || verifying}
            variant="primary"
            size="large"
            style={styles.orderBtn}
          />
        </View>
      </KeyboardAvoidingView>

      <RazorpayCheckoutModal
        visible={showRazorpayModal}
        orderConfig={razorpayOrderConfig}
        prefill={{
          name: customerName.trim(),
          email: email.trim(),
          contact: phone.trim(),
        }}
        onSuccess={handleRazorpaySuccess}
        onCancel={handleRazorpayCancel}
        onFailure={handleRazorpayFailure}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 120,
  },
  recoveryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  recoveryTextCol: {
    flex: 1,
  },
  recoveryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  recoverySub: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
  },
  recoveryBtn: {
    backgroundColor: '#D97706',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
  },
  recoveryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  dealerNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  dealerNoticeText: {
    ...Typography.caption,
    color: '#1E3A8A',
    flex: 1,
  },
  bold: {
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.h4,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  selectedPaymentOption: {
    borderColor: Colors.primary,
    backgroundColor: '#FAFDFE',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  radioSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  paymentInfoCol: {
    flex: 1,
  },
  paymentName: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  paymentDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  testModeNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.xs,
  },
  testModeText: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    flex: 1,
  },
  summaryItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  summaryQty: {
    ...Typography.captionBold,
    color: Colors.primary,
    width: 30,
  },
  summaryName: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  summaryTotal: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  summaryVal: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  freeGreen: {
    ...Typography.bodyBold,
    color: Colors.success,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.xs,
  },
  totalLabel: {
    ...Typography.h4,
    color: Colors.text,
    fontWeight: '700',
  },
  totalVal: {
    ...Typography.h3,
    color: Colors.primary,
    fontWeight: '800',
  },
  verifyingBar: {
    position: 'absolute',
    bottom: 76,
    left: 0,
    right: 0,
    backgroundColor: '#E8F2FD',
    paddingVertical: 8,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#B8D8F9',
  },
  verifyingText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  footerLabel: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  footerAmount: {
    ...Typography.h3,
    color: Colors.primary,
    fontWeight: '800',
  },
  orderBtn: {
    minWidth: 160,
  },
});
