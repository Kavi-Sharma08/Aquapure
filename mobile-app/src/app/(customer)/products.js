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
import { Ionicons } from '@expo/vector-icons';
import { productService } from '../../services/productService';
import { PRODUCT_CATEGORIES } from '../../constants/categories';
import ProductCard from '../../components/product/ProductCard';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import { Colors, Spacing, Typography, BorderRadius } from '../../constants/theme';

export default function CustomerProductsScreen() {
  const params = useLocalSearchParams();
  const initialCategory = params.category || 'all';
  const initialSearch = params.search || '';

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [search, setSearch] = useState(initialSearch);
  const [sortBy, setSortBy] = useState('rating'); // 'rating' | 'price_low' | 'price_high'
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

      // Sort results
      let sorted = [...data];
      if (sortBy === 'price_low') {
        sorted.sort((a, b) => (a.discountPrice || a.retailPrice) - (b.discountPrice || b.retailPrice));
      } else if (sortBy === 'price_high') {
        sorted.sort((a, b) => (b.discountPrice || b.retailPrice) - (a.discountPrice || a.retailPrice));
      } else if (sortBy === 'rating') {
        sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      }

      setProducts(sorted);
    } catch (e) {
      console.error('Error fetching products:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchProducts();
  }, [selectedCategory, search, sortBy]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchProducts();
  };

  const categories = [{ id: 'all', name: 'All Products' }, ...PRODUCT_CATEGORIES];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header with Search */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Browse Catalogue</Text>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search water purifiers, filters..."
          style={styles.searchBar}
        />
      </View>

      {/* Category Filter Horizontal Pills */}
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

      {/* Sorting bar & Result Count */}
      <View style={styles.sortBar}>
        <Text style={styles.countText}>{products.length} Products</Text>
        <View style={styles.sortActions}>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'rating' && styles.activeSortButton]}
            onPress={() => setSortBy('rating')}
          >
            <Text style={[styles.sortText, sortBy === 'rating' && styles.activeSortText]}>Popular</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'price_low' && styles.activeSortButton]}
            onPress={() => setSortBy('price_low')}
          >
            <Text style={[styles.sortText, sortBy === 'price_low' && styles.activeSortText]}>Price ↑</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortButton, sortBy === 'price_high' && styles.activeSortButton]}
            onPress={() => setSortBy('price_high')}
          >
            <Text style={[styles.sortText, sortBy === 'price_high' && styles.activeSortText]}>Price ↓</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Product Grid */}
      {loading ? (
        <LoadingSpinner message="Loading products..." fullScreen />
      ) : products.length === 0 ? (
        <EmptyState
          icon="water-outline"
          title="No products found"
          description="Try selecting another category or clearing your search term."
          actionLabel="View All Products"
          onAction={() => {
            setSelectedCategory('all');
            setSearch('');
          }}
        />
      ) : (
        <FlatList
          data={products}
          keyExtractor={item => item.id}
          numColumns={2}
          contentContainerStyle={styles.listContainer}
          columnWrapperStyle={styles.columnWrapper}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[Colors.primary]} />
          }
          renderItem={({ item }) => (
            <View style={styles.cardWrapper}>
              <ProductCard product={item} />
            </View>
          )}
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
    borderBottomColor: Colors.borderLight,
  },
  headerTitle: {
    ...Typography.h2,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  searchBar: {
    marginBottom: Spacing.xs,
  },
  categoriesContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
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
    backgroundColor: Colors.primary,
  },
  pillText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  activePillText: {
    color: '#FFFFFF',
  },
  sortBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: '#FAFDFE',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  countText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  sortActions: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  sortButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  activeSortButton: {
    backgroundColor: Colors.primaryLight,
  },
  sortText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  activeSortText: {
    color: Colors.primary,
    fontWeight: '700',
  },
  listContainer: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  columnWrapper: {
    justifyContent: 'space-between',
  },
  cardWrapper: {
    width: '48.5%',
  },
});
