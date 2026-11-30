import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { productService } from '../../services/productService';
import { PRODUCT_CATEGORIES } from '../../constants/categories';
import DealerProductCard from '../../components/product/DealerProductCard';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import { Colors, Spacing, Typography, BorderRadius } from '../../constants/theme';

export default function DealerProductsScreen() {
  const params = useLocalSearchParams();
  const [selectedCategory, setSelectedCategory] = useState(params.category || 'all');
  const [search, setSearch] = useState(params.search || '');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (params.category) setSelectedCategory(params.category);
    if (params.search) setSearch(params.search);
  }, [params.category, params.search]);

  const fetchProducts = async () => {
    try {
      const data = await productService.getProducts({
        category: selectedCategory === 'all' ? null : selectedCategory,
        searchQuery: search,
      });
      setProducts(data);
    } catch (e) {
      console.error('Error fetching wholesale products:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchProducts();
  }, [selectedCategory, search]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchProducts();
  };

  const categories = [{ id: 'all', name: 'All Wholesale' }, ...PRODUCT_CATEGORIES];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Wholesale Catalog</Text>
        <Text style={styles.headerSubtitle}>Bulk pricing with minimum order quantities</Text>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search wholesale lots, filters, spares..."
          style={styles.searchBar}
        />
      </View>

      {/* Category Pills */}
      <View style={styles.categoriesContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={categories}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.categoriesPills}
          renderItem={({ item }) => {
            const isSelected = selectedCategory === item.id;
            return (
              <TouchableOpacity
                onPress={() => setSelectedCategory(item.id)}
                style={[styles.pill, isSelected && styles.activePill]}
              >
                <Text style={[styles.pillText, isSelected && styles.activePillText]}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Result Count */}
      <View style={styles.countBar}>
        <Text style={styles.countText}>
          {products.length} Wholesale Items Available
        </Text>
      </View>

      {loading ? (
        <LoadingSpinner message="Fetching wholesale lots..." fullScreen />
      ) : products.length === 0 ? (
        <EmptyState
          icon="cube-outline"
          title="No wholesale products found"
          description="Try changing category or searching with different keywords."
          actionLabel="View All Wholesale"
          onAction={() => {
            setSelectedCategory('all');
            setSearch('');
          }}
        />
      ) : (
        <FlatList
          data={products}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#1E3A8A']} />
          }
          renderItem={({ item }) => <DealerProductCard product={item} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  headerTitle: {
    ...Typography.h2,
    color: '#1E3A8A',
  },
  headerSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: Spacing.sm,
  },
  searchBar: {
    marginBottom: Spacing.xs,
  },
  categoriesContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  categoriesPills: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  pill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: '#F1F5F9',
    marginRight: Spacing.xs,
  },
  activePill: {
    backgroundColor: '#1E3A8A',
  },
  pillText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  activePillText: {
    color: '#FFFFFF',
  },
  countBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: '#FAFDFE',
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  countText: {
    ...Typography.captionBold,
    color: '#1E3A8A',
  },
  listContainer: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
});
