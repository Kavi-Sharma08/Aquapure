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

export default function DealerCartScreen() {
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
          <Text style={styles.headerTitle}>Wholesale Bulk Cart</Text>
        </View>
        <View style={styles.emptyContainer}>
          <EmptyState
            icon="cart-outline"
            title="Bulk cart is empty"
            description="Add minimum quantity lots from the wholesale catalog to place bulk dealer orders."
            actionLabel="Browse Wholesale Catalog"
            onAction={() => router.push('/(dealer)/products')}
          />
        </View>
      </SafeAreaView>
    );
  }

  // Calculate total retail value to show dealer savings
  const totalRetailValue = items.reduce(
    (acc, it) => acc + (it.retailPrice || it.wholesalePrice) * it.quantity,
    0
  );
  const totalSavings = totalRetailValue - subtotal;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Wholesale Bulk Cart</Text>
          <Text style={styles.itemCountText}>{totalItemCount} total units in bulk order</Text>
        </View>
        <TouchableOpacity onPress={clearCart} style={styles.clearBtn}>
          <Text style={styles.clearBtnText}>Clear Cart</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Dealer Wholesale Savings Banner */}
        {totalSavings > 0 && (
          <View style={styles.savingsBanner}>
            <Ionicons name="sparkles" size={20} color="#047857" />
            <Text style={styles.savingsText}>
              Dealer Wholesale Savings: <Text style={styles.savingsBold}>₹{totalSavings.toLocaleString()}</Text> below retail MRP!
            </Text>
          </View>
        )}

        {/* Bulk Items List */}
        <View style={styles.itemsList}>
          {items.map(item => {
            const wholesalePrice = item.wholesalePrice || item.retailPrice || 0;
            const itemTotal = wholesalePrice * item.quantity;
            const minQty = item.minOrderQuantity || 1;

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

                  <View style={styles.moqIndicator}>
                    <Text style={styles.moqText}>Min Order Qty: {minQty} pcs</Text>
                  </View>

                  <View style={styles.itemPriceQtyRow}>
                    <View>
                      <Text style={styles.unitPrice}>₹{wholesalePrice.toLocaleString()} / unit</Text>
                      <Text style={styles.totalItemPrice}>
                        Lot Total: ₹{itemTotal.toLocaleString()}
                      </Text>
                    </View>

                    <QuantitySelector
                      quantity={item.quantity}
                      onQuantityChange={newQty => updateQuantity(item.productId || item.id, newQty)}
                      min={minQty}
                      step={minQty > 1 ? minQty : 1}
                      max={item.stock || 500}
                      size="small"
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* Bill Summary */}
        <View style={[styles.billCard, Shadows.sm]}>
          <Text style={styles.billTitle}>Wholesale Invoice Estimate</Text>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Retail MRP Equivalent</Text>
            <Text style={styles.billValue}>₹{totalRetailValue.toLocaleString()}</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Dealer Wholesale Discount</Text>
            <Text style={styles.discountGreen}>-₹{totalSavings.toLocaleString()}</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>B2B Freight / Transport</Text>
            <Text style={styles.freeGreen}>FREE (Dealer Partner)</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Wholesale Amount</Text>
            <Text style={styles.totalAmount}>₹{totalAmount.toLocaleString()}</Text>
          </View>
          <Text style={styles.gstNote}>* Prices include GST where applicable. Tax invoice will be issued.</Text>
        </View>
      </ScrollView>

      {/* Sticky Bottom Footer */}
      <View style={[styles.checkoutFooter, Shadows.lg]}>
        <View>
          <Text style={styles.footerTotalLabel}>Total Bulk Payable</Text>
          <Text style={styles.footerTotalVal}>₹{totalAmount.toLocaleString()}</Text>
        </View>
        <Button
          title="Place Wholesale Order"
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
    borderBottomColor: '#DBEAFE',
  },
  headerTitle: {
    ...Typography.h2,
    color: '#1E3A8A',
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
  savingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  savingsText: {
    ...Typography.caption,
    color: '#065F46',
    flex: 1,
  },
  savingsBold: {
    fontWeight: '800',
    color: '#047857',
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
    borderColor: '#DBEAFE',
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
  },
  itemHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemBrand: {
    ...Typography.captionBold,
    color: '#1E3A8A',
    textTransform: 'uppercase',
  },
  itemName: {
    ...Typography.bodyMedium,
    color: Colors.text,
    marginTop: 2,
  },
  moqIndicator: {
    marginTop: 2,
  },
  moqText: {
    ...Typography.tiny,
    color: '#2563EB',
    fontWeight: '600',
  },
  itemPriceQtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: Spacing.sm,
  },
  unitPrice: {
    ...Typography.bodyBold,
    color: '#1E3A8A',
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
    borderColor: '#DBEAFE',
    marginBottom: Spacing.lg,
  },
  billTitle: {
    ...Typography.h4,
    color: '#1E3A8A',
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
  discountGreen: {
    ...Typography.bodyBold,
    color: Colors.success,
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
    color: '#1E3A8A',
    fontWeight: '700',
  },
  totalAmount: {
    ...Typography.h3,
    color: '#1E3A8A',
    fontWeight: '800',
  },
  gstNote: {
    ...Typography.tiny,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
  },
  checkoutFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#DBEAFE',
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
    color: '#1E3A8A',
    fontWeight: '800',
  },
  checkoutBtn: {
    minWidth: 180,
    backgroundColor: '#1E3A8A',
  },
});
