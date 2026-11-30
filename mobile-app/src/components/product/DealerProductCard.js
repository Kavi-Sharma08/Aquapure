import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useCart } from '../../context/CartContext';

export default function DealerProductCard({ product, style }) {
  const router = useRouter();
  const { addItem } = useCart();

  if (!product) return null;

  const minQty = product.minOrderQuantity || 5;
  const savings =
    product.retailPrice && product.wholesalePrice
      ? product.retailPrice - product.wholesalePrice
      : 0;

  const handlePress = () => {
    router.push({
      pathname: '/product/[id]',
      params: { id: product.id },
    });
  };

  const handleAddBulk = () => {
    addItem(product, minQty);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={handlePress}
      style={[styles.card, Shadows.sm, style]}
    >
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: product.imageUrl || 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=400' }}
          style={styles.image}
          resizeMode="cover"
        />
        <View style={styles.wholesaleBadge}>
          <Text style={styles.wholesaleBadgeText}>WHOLESALE</Text>
        </View>
        <View style={styles.moqBadge}>
          <Text style={styles.moqBadgeText}>Min Qty: {minQty}</Text>
        </View>
      </View>

      <View style={styles.content}>
        <Text style={styles.brand} numberOfLines={1}>
          {product.brand || 'AquaPure'}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>

        {/* Stock & MOQ indicator */}
        <View style={styles.metaRow}>
          <View style={styles.stockBadge}>
            <Ionicons name="cube-outline" size={13} color={Colors.primary} />
            <Text style={styles.stockText}>Stock: {product.stock || 0} units</Text>
          </View>
        </View>

        {/* Wholesale pricing details */}
        <View style={styles.pricingBox}>
          <View>
            <Text style={styles.priceLabel}>Wholesale Unit Rate</Text>
            <Text style={styles.wholesalePrice}>
              ₹{(product.wholesalePrice || product.retailPrice || 0).toLocaleString()}
            </Text>
          </View>
          <View style={styles.retailCompare}>
            <Text style={styles.retailLabel}>Retail MRP</Text>
            <Text style={styles.retailValue}>₹{product.retailPrice?.toLocaleString() || '-'}</Text>
            {savings > 0 && (
              <Text style={styles.marginText}>Margin: ₹{savings.toLocaleString()}/unit</Text>
            )}
          </View>
        </View>

        {/* Add to bulk cart button */}
        <TouchableOpacity
          onPress={handleAddBulk}
          style={styles.bulkAddButton}
          activeOpacity={0.8}
        >
          <Ionicons name="bag-add-outline" size={18} color="#FFFFFF" />
          <Text style={styles.bulkAddText}>Add Bulk ({minQty} pcs)</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#DBEAFE',
    marginBottom: Spacing.md,
  },
  imageContainer: {
    width: '100%',
    height: 140,
    backgroundColor: '#F8FAFC',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  wholesaleBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
  },
  wholesaleBadgeText: {
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  moqBadge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
  },
  moqBadgeText: {
    fontSize: 10,
    color: Colors.primary,
    fontWeight: '700',
  },
  content: {
    padding: Spacing.md,
  },
  brand: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  name: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.text,
    marginTop: 2,
    minHeight: 38,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stockText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  pricingBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F0F7FF',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: '#E0EEFF',
  },
  priceLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  wholesalePrice: {
    fontSize: 18,
    color: Colors.primaryDark,
    fontWeight: '800',
  },
  retailCompare: {
    alignItems: 'flex-end',
  },
  retailLabel: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  retailValue: {
    fontSize: 12,
    color: Colors.textMuted,
    textDecorationLine: 'line-through',
  },
  marginText: {
    fontSize: 10,
    color: Colors.success,
    fontWeight: '700',
  },
  bulkAddButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.primary,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
  },
  bulkAddText: {
    fontWeight: '700',
    color: '#FFFFFF',
    fontSize: 13,
  },
});
