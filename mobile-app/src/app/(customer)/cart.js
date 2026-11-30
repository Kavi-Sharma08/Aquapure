import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../../context/CartContext';
import QuantitySelector from '../../components/product/QuantitySelector';
import EmptyState from '../../components/common/EmptyState';
import Button from '../../components/common/Button';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function CustomerCartScreen() {
  const router = useRouter();
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    subtotal,
    deliveryCharges,
    totalAmount,
    totalItemCount,
  } = useCart();

  const handleCheckout = () => {
    router.push('/checkout');
  };

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Shopping Cart</Text>
        </View>
        <View style={styles.emptyContainer}>
          <EmptyState
            icon="cart-outline"
            title="Your cart is empty"
            description="Looks like you haven't added any water purifiers or spare parts to your cart yet."
            actionLabel="Start Shopping"
            onAction={() => router.push('/(customer)/products')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Shopping Cart</Text>
          <Text style={styles.itemCountText}>{totalItemCount} items</Text>
        </View>
        <TouchableOpacity onPress={clearCart} style={styles.clearBtn}>
          <Text style={styles.clearBtnText}>Clear All</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Delivery threshold badge */}
        {subtotal < 1000 ? (
          <View style={styles.deliveryPromo}>
            <Ionicons name="information-circle" size={20} color={Colors.primary} />
            <Text style={styles.deliveryPromoText}>
              Add ₹{(1000 - subtotal).toLocaleString()} more for <Text style={styles.freeBold}>FREE Delivery</Text>!
            </Text>
          </View>
        ) : (
          <View style={[styles.deliveryPromo, styles.freeDeliveryPromo]}>
            <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
            <Text style={[styles.deliveryPromoText, styles.freeDeliveryText]}>
              🎉 You've unlocked FREE Standard Delivery!
            </Text>
          </View>
        )}

        {/* Cart Item Cards */}
        <View style={styles.itemsList}>
          {items.map(item => {
            const unitPrice = item.discountPrice || item.retailPrice || 0;
            const itemTotal = unitPrice * item.quantity;

            return (
              <View key={item.productId || item.id} style={[styles.itemCard, Shadows.sm]}>
                <Image
                  source={{ uri: item.imageUrl || 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=200' }}
                  style={styles.itemImage}
                  resizeMode="cover"
                />

                <View style={styles.itemDetails}>
                  <View style={styles.itemHeaderRow}>
                    <Text style={styles.itemBrand}>{item.brand || 'AquaPure'}</Text>
                    <TouchableOpacity
                      onPress={() => removeItem(item.productId || item.id)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>

                  <View style={styles.itemPriceQtyRow}>
                    <View>
                      <Text style={styles.unitPrice}>₹{unitPrice.toLocaleString()}</Text>
                      {item.quantity > 1 && (
                        <Text style={styles.totalItemPrice}>
                          Total: ₹{itemTotal.toLocaleString()}
                        </Text>
                      )}
                    </View>

                    <QuantitySelector
                      quantity={item.quantity}
                      onQuantityChange={newQty => updateQuantity(item.productId || item.id, newQty)}
                      min={1}
                      max={item.stock || 50}
                      size="small"
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* Bill Summary Breakdown */}
        <View style={[styles.billCard, Shadows.sm]}>
          <Text style={styles.billTitle}>Price Details</Text>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Subtotal ({totalItemCount} items)</Text>
            <Text style={styles.billValue}>₹{subtotal.toLocaleString()}</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Delivery Charges</Text>
            {deliveryCharges === 0 ? (
              <Text style={styles.freeGreen}>FREE</Text>
            ) : (
              <Text style={styles.billValue}>₹{deliveryCharges}</Text>
            )}
          </View>

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Payable</Text>
            <Text style={styles.totalAmount}>₹{totalAmount.toLocaleString()}</Text>
          </View>
        </View>

        {/* Safe Shopping Guarantee */}
        <View style={styles.guaranteeRow}>
          <Ionicons name="shield-checkmark" size={18} color={Colors.success} />
          <Text style={styles.guaranteeText}>
            Safe & secure checkout with genuine warranty
          </Text>
        </View>
      </ScrollView>

      {/* Sticky Bottom Checkout Footer */}
      <View style={[styles.checkoutFooter, Shadows.lg]}>
        <View>
          <Text style={styles.footerTotalLabel}>Total Amount</Text>
          <Text style={styles.footerTotalVal}>₹{totalAmount.toLocaleString()}</Text>
        </View>
        <Button
          title="Proceed to Checkout"
          onPress={handleCheckout}
          variant="primary"
          size="large"
          style={styles.checkoutBtn}
          icon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
        />
      </View>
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
  itemCountText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  clearBtn: {
    padding: Spacing.xs,
  },
  clearBtnText: {
    ...Typography.captionBold,
    color: Colors.danger,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 110,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deliveryPromo: {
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
  freeDeliveryPromo: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  deliveryPromoText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
  },
  freeDeliveryText: {
    color: '#065F46',
    fontWeight: '600',
  },
  freeBold: {
    fontWeight: '700',
    color: Colors.primary,
  },
  itemsList: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  itemImage: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.md,
    backgroundColor: '#F1F5F9',
  },
  itemDetails: {
    flex: 1,
    marginLeft: Spacing.md,
    justifyContent: 'space-between',
  },
  itemHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemBrand: {
    ...Typography.captionBold,
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  itemName: {
    ...Typography.bodyMedium,
    color: Colors.text,
    marginTop: 2,
  },
  itemPriceQtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: Spacing.sm,
  },
  unitPrice: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  totalItemPrice: {
    ...Typography.tiny,
    color: Colors.textSecondary,
  },
  billCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: Spacing.lg,
  },
  billTitle: {
    ...Typography.h4,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  billLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  billValue: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  freeGreen: {
    ...Typography.bodyBold,
    color: Colors.success,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.md,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    ...Typography.h4,
    color: Colors.text,
    fontWeight: '700',
  },
  totalAmount: {
    ...Typography.h3,
    color: Colors.primary,
    fontWeight: '800',
  },
  guaranteeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
  guaranteeText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  checkoutFooter: {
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
  footerTotalLabel: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  footerTotalVal: {
    ...Typography.h3,
    color: Colors.primary,
    fontWeight: '800',
  },
  checkoutBtn: {
    minWidth: 180,
  },
});
