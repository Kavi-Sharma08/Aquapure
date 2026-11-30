import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import { PRODUCT_CATEGORIES } from '../../constants/categories';
import ProductCard from '../../components/product/ProductCard';
import CategoryCard from '../../components/product/CategoryCard';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function CustomerHomeScreen() {
  const router = useRouter();
  const { profile } = useAuth();

  const [search, setSearch] = useState('');
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [recentProducts, setRecentProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [featured, best, recent] = await Promise.all([
        productService.getFeaturedProducts(6),
        productService.getBestSellers(6),
        productService.getRecentProducts(6),
      ]);
      setFeaturedProducts(featured);
      setBestSellers(best);
      setRecentProducts(recent);
    } catch (e) {
      console.error('Error loading home data:', e);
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
        pathname: '/(customer)/products',
        params: { search: search.trim() },
      });
    }
  };

  const handleCategoryPress = categoryId => {
    router.push({
      pathname: '/(customer)/products',
      params: { category: categoryId },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoIcon}>💧</Text>
          </View>
          <View>
            <Text style={styles.brandTitle}>AquaPure</Text>
            <Text style={styles.welcomeUser} numberOfLines={1}>
              Hi, {profile?.name?.split(' ')[0] || 'Customer'}
            </Text>
          </View>
        </View>

        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push('/services')}
          >
            <Ionicons name="construct-outline" size={22} color={Colors.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => router.push('/notifications')}
          >
            <Ionicons name="notifications-outline" size={22} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[Colors.primary]} />}
      >
        {/* Search Bar */}
        <View style={styles.searchSection}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            onSubmit={handleSearchSubmit}
            placeholder="Search purifiers, filters, spares..."
          />
        </View>

        {/* Hero Promotional Banner */}
        <View style={[styles.heroBanner, Shadows.md]}>
          <View style={styles.bannerContent}>
            <View style={styles.pillBadge}>
              <Text style={styles.pillText}>PURE WATER GUARANTEE</Text>
            </View>
            <Text style={styles.bannerTitle}>Next-Gen Alkaline RO Purifiers</Text>
            <Text style={styles.bannerSubtitle}>Up to 25% OFF + Free Installation</Text>
            <TouchableOpacity
              style={styles.bannerBtn}
              onPress={() => handleCategoryPress('purifiers')}
            >
              <Text style={styles.bannerBtnText}>Explore Offers</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <Image
            source={{ uri: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=500' }}
            style={styles.bannerImage}
            resizeMode="cover"
          />
        </View>

        {/* Service Booking Quick Promo */}
        <TouchableOpacity
          activeOpacity={0.9}
          style={[styles.serviceBar, Shadows.sm]}
          onPress={() => router.push('/services')}
        >
          <View style={styles.serviceIconCircle}>
            <Ionicons name="build" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.serviceTextCol}>
            <Text style={styles.serviceBarTitle}>Need Purifier Servicing or Repair?</Text>
            <Text style={styles.serviceBarSubtitle}>Certified technicians at your doorstep in 2 hours</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
        </TouchableOpacity>

        {/* Categories Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Product Categories</Text>
          <TouchableOpacity onPress={() => router.push('/(customer)/products')}>
            <Text style={styles.seeAll}>See All</Text>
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

        {/* Featured Products */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Featured Water Purifiers</Text>
          <TouchableOpacity onPress={() => handleCategoryPress('purifiers')}>
            <Text style={styles.seeAll}>View More</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <LoadingSpinner />
        ) : (
          <View style={styles.gridContainer}>
            {featuredProducts.slice(0, 4).map(prod => (
              <View key={prod.id} style={styles.gridItem}>
                <ProductCard product={prod} />
              </View>
            ))}
          </View>
        )}

        {/* Best Sellers */}
        {bestSellers.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Best Sellers</Text>
              <TouchableOpacity onPress={() => router.push('/(customer)/products')}>
                <Text style={styles.seeAll}>View All</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.gridContainer}>
              {bestSellers.slice(0, 4).map(prod => (
                <View key={prod.id} style={styles.gridItem}>
                  <ProductCard product={prod} />
                </View>
              ))}
            </View>
          </>
        )}

        {/* Spares & Filters Banner */}
        <View style={[styles.sparesBanner, Shadows.sm]}>
          <View style={styles.sparesContent}>
            <Text style={styles.sparesTitle}>100% Original Spares & Filters</Text>
            <Text style={styles.sparesDesc}>RO Membranes, Carbon filters, UV lamps & SV Valves</Text>
            <TouchableOpacity
              style={styles.sparesBtn}
              onPress={() => handleCategoryPress('filters')}
            >
              <Text style={styles.sparesBtnText}>Shop Filters & Membranes</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recently Added */}
        {recentProducts.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recently Added</Text>
              <TouchableOpacity onPress={() => router.push('/(customer)/products')}>
                <Text style={styles.seeAll}>View All</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.gridContainer}>
              {recentProducts.slice(0, 4).map(prod => (
                <View key={prod.id} style={styles.gridItem}>
                  <ProductCard product={prod} />
                </View>
              ))}
            </View>
          </>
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
    borderBottomColor: Colors.borderLight,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  logoCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoIcon: {
    fontSize: 22,
  },
  brandTitle: {
    ...Typography.h3,
    color: Colors.primary,
    fontWeight: '800',
  },
  welcomeUser: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.borderLight,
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
  heroBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: '#1E3A8A',
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    position: 'relative',
    height: 160,
  },
  bannerImage: {
    position: 'absolute',
    right: -20,
    top: 0,
    bottom: 0,
    width: 170,
    opacity: 0.35,
  },
  bannerContent: {
    padding: Spacing.lg,
    justifyContent: 'center',
    height: '100%',
    width: '75%',
    zIndex: 1,
  },
  pillBadge: {
    backgroundColor: '#3B82F6',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    marginBottom: 6,
  },
  pillText: {
    ...Typography.tiny,
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bannerTitle: {
    ...Typography.h3,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  bannerSubtitle: {
    ...Typography.caption,
    color: '#BFDBFE',
    marginTop: 2,
    marginBottom: Spacing.sm,
  },
  bannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    alignSelf: 'flex-start',
    gap: 4,
  },
  bannerBtnText: {
    ...Typography.captionBold,
    color: '#FFFFFF',
  },
  serviceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  serviceIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  serviceTextCol: {
    flex: 1,
  },
  serviceBarTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  serviceBarSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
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
    color: Colors.primary,
  },
  categoriesList: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.lg,
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48.5%',
  },
  sparesBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
    backgroundColor: '#EFF6FF',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  sparesContent: {},
  sparesTitle: {
    ...Typography.h4,
    color: '#1E3A8A',
  },
  sparesDesc: {
    ...Typography.caption,
    color: '#3B82F6',
    marginTop: 2,
    marginBottom: Spacing.md,
  },
  sparesBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    alignSelf: 'flex-start',
  },
  sparesBtnText: {
    ...Typography.captionBold,
    color: '#FFFFFF',
  },
});
