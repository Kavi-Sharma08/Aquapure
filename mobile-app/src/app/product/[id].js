import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { productService } from '../../services/productService';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import Header from '../../components/common/Header';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import QuantitySelector from '../../components/product/QuantitySelector';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { isApprovedDealer } = useAuth();
  const { addItem } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    async function load() {
      try {
        const data = await productService.getProductById(id);
        setProduct(data);
        if (data) {
          const initialQty = isApprovedDealer ? (data.minOrderQuantity || 5) : 1;
          setQuantity(initialQty);
        }
      } catch (err) {
        console.error('Error fetching product details:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, isApprovedDealer]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Product Details" showBack />
        <LoadingSpinner message="Loading product information..." fullScreen />
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Product Details" showBack />
        <View style={styles.notFound}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.textMuted} />
          <Text style={styles.notFoundTitle}>Product not found</Text>
          <Button
            title="Go Back"
            onPress={() => router.back()}
            variant="primary"
            style={styles.backBtn}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isDealer = isApprovedDealer;
  const minQty = isDealer ? (product.minOrderQuantity || 5) : 1;
  const currentPrice = isDealer
    ? (product.wholesalePrice || product.retailPrice)
    : (product.discountPrice || product.retailPrice);
  const discountPercent =
    product.retailPrice && product.discountPrice && product.retailPrice > product.discountPrice
      ? Math.round(((product.retailPrice - product.discountPrice) / product.retailPrice) * 100)
      : 0;
  const wholesaleMargin =
    product.retailPrice && product.wholesalePrice
      ? product.retailPrice - product.wholesalePrice
      : 0;

  const handleAddToCart = () => {
    addItem(product, quantity);
    Alert.alert('Added to Cart! 🛒', `${quantity} unit(s) of ${product.name} added to your cart.`, [
      { text: 'Keep Shopping', style: 'cancel' },
      {
        text: 'View Cart',
        onPress: () => {
          if (isDealer) {
            router.push('/(dealer)/cart');
          } else {
            router.push('/(customer)/cart');
          }
        },
      },
    ]);
  };

  const handleBuyNow = () => {
    addItem(product, quantity);
    router.push('/checkout');
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title={product.brand || 'AquaPure'}
        subtitle={product.category}
        showBack
        rightAction={
          <TouchableOpacity
            onPress={() => router.push(isDealer ? '/(dealer)/cart' : '/(customer)/cart')}
            style={styles.cartIcon}
          >
            <Ionicons name="cart-outline" size={24} color={Colors.text} />
          </TouchableOpacity>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Product Image */}
        <View style={styles.imageBox}>
          <Image
            source={{ uri: product.imageUrl || 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=800' }}
            style={styles.mainImage}
            resizeMode="contain"
          />
          {isDealer ? (
            <View style={styles.wholesaleLotBadge}>
              <Text style={styles.wholesaleLotText}>WHOLESALE B2B</Text>
            </View>
          ) : (
            discountPercent > 0 && (
              <View style={styles.discountBadge}>
                <Text style={styles.discountText}>{discountPercent}% OFF</Text>
              </View>
            )
          )}
        </View>

        {/* Product Main Info */}
        <View style={styles.infoSection}>
          <Text style={styles.brand}>{product.brand || 'AquaPure'}</Text>
          <Text style={styles.title}>{product.name}</Text>

          {/* Rating & Stock */}
          <View style={styles.ratingStockRow}>
            <View style={styles.ratingBox}>
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text style={styles.ratingNum}>{product.rating || '4.5'}</Text>
              <Text style={styles.ratingCount}>• Genuine Certified</Text>
            </View>
            <Text style={styles.stockStatus}>
              {product.stock > 0 ? (
                <Text style={styles.inStock}>● {product.stock} Units in Stock</Text>
              ) : (
                <Text style={styles.outStock}>● Out of Stock</Text>
              )}
            </Text>
          </View>

          {/* Pricing Box */}
          <View style={[styles.pricingContainer, isDealer && styles.dealerPricingBox]}>
            {isDealer ? (
              <View>
                <View style={styles.priceRow}>
                  <Text style={styles.wholesalePriceLabel}>Wholesale Rate:</Text>
                  <Text style={styles.dealerPrice}>₹{currentPrice.toLocaleString()}</Text>
                  <Text style={styles.perUnitText}>/ unit</Text>
                </View>
                <View style={styles.dealerMetaRow}>
                  <Text style={styles.retailCompareText}>
                    Retail MRP: ₹{product.retailPrice?.toLocaleString()}
                  </Text>
                  {wholesaleMargin > 0 && (
                    <Text style={styles.dealerMarginBadge}>
                      Your Margin: ₹{wholesaleMargin.toLocaleString()}/unit
                    </Text>
                  )}
                </View>
                <Text style={styles.moqNote}>
                  Minimum Order Quantity: {minQty} units for wholesale pricing.
                </Text>
              </View>
            ) : (
              <View>
                <View style={styles.priceRow}>
                  <Text style={styles.price}>₹{currentPrice.toLocaleString()}</Text>
                  {product.discountPrice && product.discountPrice < product.retailPrice && (
                    <Text style={styles.mrp}>₹{product.retailPrice.toLocaleString()}</Text>
                  )}
                  {discountPercent > 0 && (
                    <Text style={styles.savingsText}>Save ₹{(product.retailPrice - currentPrice).toLocaleString()}</Text>
                  )}
                </View>
                <Text style={styles.taxInclusive}>Inclusive of all taxes • Free Delivery above ₹1000</Text>
              </View>
            )}
          </View>

          {/* Quantity Selector */}
          <View style={styles.quantitySection}>
            <View>
              <Text style={styles.quantityLabel}>Quantity</Text>
              {isDealer && (
                <Text style={styles.moqHelper}>Minimum {minQty} pcs for B2B lots</Text>
              )}
            </View>
            <QuantitySelector
              quantity={quantity}
              onQuantityChange={setQuantity}
              min={minQty}
              step={isDealer && minQty > 1 ? minQty : 1}
              max={product.stock || 500}
            />
          </View>

          {/* Description */}
          <View style={styles.descSection}>
            <Text style={styles.sectionHeader}>Description</Text>
            <Text style={styles.descriptionText}>{product.description}</Text>
          </View>

          {/* Specifications */}
          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <View style={styles.specsSection}>
              <Text style={styles.sectionHeader}>Technical Specifications</Text>
              <View style={styles.specsTable}>
                {Object.entries(product.specifications).map(([key, val], idx) => (
                  <View
                    key={key}
                    style={[
                      styles.specRow,
                      idx % 2 === 0 ? styles.specRowEven : styles.specRowOdd,
                    ]}
                  >
                    <Text style={styles.specKey}>{key}</Text>
                    <Text style={styles.specValue}>{val}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Features Highlights */}
          <View style={styles.featuresBox}>
            <View style={styles.featurePill}>
              <Ionicons name="checkmark-done-circle" size={18} color={Colors.success} />
              <Text style={styles.featurePillText}>100% Genuine Water-Grade Parts</Text>
            </View>
            <View style={styles.featurePill}>
              <Ionicons name="shield-checkmark" size={18} color={Colors.primary} />
              <Text style={styles.featurePillText}>1 Year Warranty Protection</Text>
            </View>
            <View style={styles.featurePill}>
              <Ionicons name="construct" size={18} color={Colors.accent} />
              <Text style={styles.featurePillText}>Professional Installation Support</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Purchase Actions */}
      <View style={[styles.bottomBar, Shadows.lg]}>
        <View style={styles.totalPreview}>
          <Text style={styles.totalPreviewLabel}>Total ({quantity} units)</Text>
          <Text style={styles.totalPreviewPrice}>
            ₹{(currentPrice * quantity).toLocaleString()}
          </Text>
        </View>

        <View style={styles.actionButtons}>
          <Button
            title="Add to Cart"
            onPress={handleAddToCart}
            variant="outline"
            size="medium"
            style={styles.halfBtn}
            icon={<Ionicons name="cart-outline" size={18} color={Colors.primary} />}
          />
          <Button
            title="Buy Now"
            onPress={handleBuyNow}
            variant="primary"
            size="medium"
            style={[styles.halfBtn, isDealer && { backgroundColor: '#1E3A8A' }]}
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
  cartIcon: {
    padding: Spacing.xs,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  imageBox: {
    width: '100%',
    height: 280,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  mainImage: {
    width: '90%',
    height: '90%',
  },
  discountBadge: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    backgroundColor: Colors.danger,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  discountText: {
    ...Typography.captionBold,
    color: '#FFFFFF',
  },
  wholesaleLotBadge: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  wholesaleLotText: {
    ...Typography.captionBold,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  infoSection: {
    padding: Spacing.lg,
  },
  brand: {
    ...Typography.captionBold,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
    marginTop: 4,
  },
  ratingStockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingNum: {
    ...Typography.bodyBold,
    color: '#B45309',
  },
  ratingCount: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: 4,
  },
  stockStatus: {
    ...Typography.caption,
  },
  inStock: {
    color: Colors.success,
    fontWeight: '600',
  },
  outStock: {
    color: Colors.danger,
  },
  pricingContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dealerPricingBox: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.sm,
  },
  price: {
    ...Typography.h1,
    color: Colors.text,
    fontWeight: '800',
  },
  mrp: {
    ...Typography.body,
    color: Colors.textMuted,
    textDecorationLine: 'line-through',
  },
  savingsText: {
    ...Typography.captionBold,
    color: Colors.success,
  },
  taxInclusive: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  wholesalePriceLabel: {
    ...Typography.bodyBold,
    color: '#1E3A8A',
  },
  dealerPrice: {
    ...Typography.h1,
    color: '#1E3A8A',
    fontWeight: '800',
  },
  perUnitText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  dealerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: 4,
  },
  retailCompareText: {
    ...Typography.caption,
    color: Colors.textMuted,
    textDecorationLine: 'line-through',
  },
  dealerMarginBadge: {
    ...Typography.tiny,
    color: Colors.success,
    fontWeight: '700',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  moqNote: {
    ...Typography.tiny,
    color: '#2563EB',
    fontWeight: '600',
    marginTop: 4,
  },
  quantitySection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.borderLight,
  },
  quantityLabel: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  moqHelper: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  descSection: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    ...Typography.h4,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  descriptionText: {
    ...Typography.body,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  specsSection: {
    marginBottom: Spacing.lg,
  },
  specsTable: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  specRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
  },
  specRowEven: {
    backgroundColor: '#F8FAFC',
  },
  specRowOdd: {
    backgroundColor: '#FFFFFF',
  },
  specKey: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
    width: '40%',
  },
  specValue: {
    ...Typography.caption,
    color: Colors.text,
    width: '60%',
  },
  featuresBox: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#F8FAFC',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  featurePillText: {
    ...Typography.caption,
    color: Colors.text,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalPreview: {
    marginRight: Spacing.md,
  },
  totalPreviewLabel: {
    ...Typography.tiny,
    color: Colors.textSecondary,
  },
  totalPreviewPrice: {
    ...Typography.h3,
    color: Colors.primary,
    fontWeight: '800',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flex: 1,
  },
  halfBtn: {
    flex: 1,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  notFoundTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  backBtn: {
    marginTop: Spacing.lg,
  },
});
