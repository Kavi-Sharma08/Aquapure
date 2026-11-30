import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import { PRODUCT_CATEGORIES } from '../../constants/categories';
import DealerProductCard from '../../components/product/DealerProductCard';
import CategoryCard from '../../components/product/CategoryCard';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Badge from '../../components/common/Badge';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function DealerDashboardScreen() {
  const router = useRouter();
  const { profile } = useAuth();

  const [search, setSearch] = useState('');
  const [wholesaleProducts, setWholesaleProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const prods = await productService.getProducts({ max: 8 });
      setWholesaleProducts(prods);
    } catch (e) {
      console.error('Error loading dealer data:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleSearchSubmit = () => {
    if (search.trim()) {
      router.push({
        pathname: '/(dealer)/products',
        params: { search: search.trim() },
      });
    }
  };

  const handleCategoryPress = categoryId => {
    router.push({
      pathname: '/(dealer)/products',
      params: { category: categoryId },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Dealer Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.dealerIconCircle}>
            <Ionicons name="business" size={20} color="#FFFFFF" />
          </View>
          <View>
            <View style={styles.dealerTitleRow}>
              <Text style={styles.dealerBusinessName} numberOfLines={1}>
                {profile?.businessName || 'Authorized Dealer'}
              </Text>
              <Badge label="APPROVED" variant="dealer" size="small" />
            </View>
            <Text style={styles.contactPerson}>
              Rep: {profile?.contactPerson || profile?.name || 'Partner'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => router.push('/notifications')}
        >
          <Ionicons name="notifications-outline" size={22} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#1E3A8A']} />}
      >
        {/* Search */}
        <View style={styles.searchSection}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            onSubmit={handleSearchSubmit}
            placeholder="Search wholesale purifiers, filters, spares..."
          />
        </View>

        {/* Dealer B2B Perks Banner */}
        <View style={[styles.b2bBanner, Shadows.md]}>
          <View style={styles.b2bBadge}>
            <Text style={styles.b2bBadgeText}>AUTHORIZED WHOLESALE PORTAL</Text>
          </View>
          <Text style={styles.b2bTitle}>Direct Factory Wholesale Rates</Text>
          <Text style={styles.b2bDesc}>
            Enjoy 20% to 40% margin below MRP on bulk purifier and replacement filter lots.
          </Text>

          <View style={styles.b2bStatsRow}>
            <View style={styles.statCol}>
              <Text style={styles.statVal}>0%</Text>
              <Text style={styles.statLbl}>Freight / Delivery</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>GST</Text>
              <Text style={styles.statLbl}>Input Credit Invoices</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statVal}>MOQ</Text>
              <Text style={styles.statLbl}>Flexible Lots</Text>
            </View>
          </View>
        </View>

        {/* Wholesale Categories */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Wholesale Categories</Text>
          <TouchableOpacity onPress={() => router.push('/(dealer)/products')}>
            <Text style={styles.seeAll}>View Catalog</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesList}>
          {PRODUCT_CATEGORIES.map(cat => (
            <CategoryCard
              key={cat.id}
              category={cat}
              onPress={() => handleCategoryPress(cat.id)}
            />
          ))}
        </ScrollView>

        {/* Featured Wholesale Products */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Featured Wholesale Stock</Text>
          <TouchableOpacity onPress={() => router.push('/(dealer)/products')}>
            <Text style={styles.seeAll}>See All ({wholesaleProducts.length})</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <LoadingSpinner message="Loading wholesale catalogue..." />
        ) : (
          <View style={styles.productsGrid}>
            {wholesaleProducts.map(prod => (
              <DealerProductCard key={prod.id} product={prod} />
            ))}
          </View>
        )}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  dealerIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E3A8A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  dealerBusinessName: {
    ...Typography.bodyBold,
    color: Colors.text,
    maxWidth: 180,
  },
  contactPerson: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  notifBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: Spacing.xxxl,
  },
  searchSection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  b2bBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: '#1E3A8A',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  b2bBadge: {
    backgroundColor: '#2563EB',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.xs,
  },
  b2bBadgeText: {
    ...Typography.tiny,
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  b2bTitle: {
    ...Typography.h3,
    color: '#FFFFFF',
    fontWeight: '800',
    marginTop: 2,
  },
  b2bDesc: {
    ...Typography.caption,
    color: '#BFDBFE',
    marginTop: 2,
    lineHeight: 18,
  },
  b2bStatsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.md,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statCol: {
    alignItems: 'center',
  },
  statVal: {
    ...Typography.bodyBold,
    color: '#FFFFFF',
  },
  statLbl: {
    ...Typography.tiny,
    color: '#93C5FD',
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  seeAll: {
    ...Typography.captionBold,
    color: '#1E3A8A',
  },
  categoriesList: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  productsGrid: {
    paddingHorizontal: Spacing.lg,
  },
});
