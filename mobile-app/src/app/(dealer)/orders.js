import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { orderService } from '../../services/orderService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import Badge from '../../components/common/Badge';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function DealerOrdersScreen() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = async () => {
    if (!user) return;
    try {
      const data = await orderService.getUserOrders(user.uid);
      setOrders(data);
    } catch (e) {
      console.error('Error fetching dealer orders:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [user]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const getStatusBadge = status => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
        return <Badge label="CONFIRMED" variant="primary" size="small" />;
      case 'processing':
        return <Badge label="PROCESSING" variant="warning" size="small" />;
      case 'shipped':
        return <Badge label="DISPATCHED" variant="info" size="small" />;
      case 'delivered':
        return <Badge label="DELIVERED" variant="success" size="small" />;
      default:
        return <Badge label={status || 'PENDING'} variant="info" size="small" />;
    }
  };

  const formatDate = timestamp => {
    if (!timestamp) return 'Recent';
    if (timestamp.toDate) {
      return timestamp.toDate().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
    return new Date(timestamp).toLocaleDateString('en-IN');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Wholesale B2B Orders</Text>
        <Text style={styles.headerSubtitle}>Bulk consignments, status and invoices</Text>
      </View>

      {loading ? (
        <LoadingSpinner message="Loading wholesale orders..." fullScreen />
      ) : orders.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No wholesale orders yet"
          description="Place your first bulk order from the wholesale catalog to stock up."
        />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#1E3A8A']} />
          }
          renderItem={({ item }) => (
            <View style={[styles.orderCard, Shadows.sm]}>
              <View style={styles.orderCardHeader}>
                <View>
                  <Text style={styles.orderId}>{item.orderNumber || '#' + item.id.slice(0, 8)}</Text>
                  <Text style={styles.orderDate}>{formatDate(item.createdAt)}</Text>
                </View>
                {getStatusBadge(item.orderStatus)}
              </View>

              <View style={styles.divider} />

              <View style={styles.itemsPreview}>
                {item.items?.map((it, idx) => (
                  <View key={idx} style={styles.itemRow}>
                    <Text style={styles.itemQty}>{it.quantity} units</Text>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {it.name}
                    </Text>
                    <Text style={styles.itemTotal}>₹{it.itemTotal?.toLocaleString() || it.unitPrice?.toLocaleString()}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.divider} />

              <View style={styles.orderCardFooter}>
                <View style={styles.paymentInfo}>
                  <Text style={styles.paymentMethod}>
                    Payment:{' '}
                    {item.paymentMethod === 'COD'
                      ? 'Cash on Delivery'
                      : item.paymentMethod === 'razorpay'
                      ? `Razorpay (${item.paymentStatus === 'paid' ? 'Paid' : item.paymentStatus || 'Test'})`
                      : 'Prepaid (Simulated)'}
                  </Text>
                  {item.razorpayPaymentId ? (
                    <Text style={styles.deliveryTo} numberOfLines={1}>
                      Ref: {item.razorpayPaymentId}
                    </Text>
                  ) : null}
                  <Text style={styles.deliveryTo} numberOfLines={1}>
                    B2B Delivery: {item.customerName || item.deliveryAddress?.city || 'Warehouse'}
                  </Text>
                </View>

                <View style={styles.totalCol}>
                  <Text style={styles.totalLabel}>Total Wholesale</Text>
                  <Text style={styles.totalPrice}>₹{item.totalAmount?.toLocaleString()}</Text>
                </View>
              </View>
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
    paddingVertical: Spacing.md,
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
  },
  listContainer: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    marginBottom: Spacing.sm,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderId: {
    ...Typography.bodyBold,
    color: '#1E3A8A',
  },
  orderDate: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.md,
  },
  itemsPreview: {
    gap: Spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemQty: {
    ...Typography.captionBold,
    color: '#1E3A8A',
    width: 60,
  },
  itemName: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    marginHorizontal: Spacing.xs,
  },
  itemTotal: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  orderCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  paymentInfo: {
    flex: 1,
    marginRight: Spacing.md,
  },
  paymentMethod: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  deliveryTo: {
    ...Typography.tiny,
    color: Colors.textMuted,
    marginTop: 2,
  },
  totalCol: {
    alignItems: 'flex-end',
  },
  totalLabel: {
    ...Typography.tiny,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  totalPrice: {
    ...Typography.h3,
    color: '#1E3A8A',
    fontWeight: '800',
  },
});
