import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/notificationService';
import Header from '../../components/common/Header';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function NotificationsScreen() {
  const router = useRouter();
  const { user, role } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!user?.uid) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = notificationService.subscribeToUserNotifications(
      user.uid,
      data => {
        setNotifications(data);
        setLoading(false);
        setRefreshing(false);
      },
      () => {
        setLoading(false);
        setRefreshing(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const unreadCount = useMemo(
    () => notifications.filter(n => !n.isRead).length,
    [notifications]
  );

  const handleRefresh = async () => {
    if (!user?.uid) return;
    setRefreshing(true);
    try {
      const data = await notificationService.getUserNotifications(user.uid);
      setNotifications(data);
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    try {
      await notificationService.markAllAsRead(notifications);
    } catch (e) {
      console.warn('Could not mark all notifications as read:', e.message);
    }
  };

  const handlePressNotification = async item => {
    if (!item.isRead) {
      setNotifications(prev =>
        prev.map(n => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      await notificationService.markAsRead(item.id);
    }

    if (item.type === 'order') {
      router.push(role === 'dealer' ? '/(dealer)/orders' : '/(customer)/orders');
    } else if (item.type === 'service') {
      router.push('/services');
    } else if (item.type === 'dealer') {
      router.push(role === 'dealer' ? '/(dealer)' : '/dealer-pending');
    }
  };

  const formatDate = timestamp => {
    if (!timestamp) return 'Just now';
    if (timestamp.toDate) {
      return timestamp.toDate().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return new Date(timestamp).toLocaleDateString('en-IN');
  };

  const getIcon = type => {
    switch (type) {
      case 'order':
        return { name: 'receipt', color: Colors.primary, bg: Colors.primaryLight };
      case 'service':
        return { name: 'construct', color: Colors.accent, bg: '#FFF7ED' };
      case 'dealer':
        return { name: 'business', color: '#1E3A8A', bg: '#EFF6FF' };
      default:
        return { name: 'notifications', color: Colors.success, bg: Colors.successLight };
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Notifications" showBack />

      {/* Action & Status Bar */}
      <View style={styles.noticeBar}>
        <View style={styles.noticeLeft}>
          <Ionicons name="notifications-outline" size={16} color={Colors.primary} />
          <Text style={styles.noticeText}>
            {unreadCount > 0 ? `${unreadCount} unread update(s)` : 'All caught up'}
          </Text>
        </View>
        {unreadCount > 0 && (
          <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
            <Ionicons name="checkmark-done" size={15} color={Colors.primary} />
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <LoadingSpinner message="Loading updates..." fullScreen />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="No notifications yet"
          description="You will receive alerts here when your orders are confirmed, shipped, or service visits are scheduled."
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[Colors.primary]} />
          }
          renderItem={({ item }) => {
            const iconInfo = getIcon(item.type);
            return (
              <TouchableOpacity
                onPress={() => handlePressNotification(item)}
                activeOpacity={0.8}
                style={[
                  styles.notificationCard,
                  Shadows.sm,
                  !item.isRead && styles.unreadCard,
                ]}
              >
                <View style={[styles.iconCircle, { backgroundColor: iconInfo.bg }]}>
                  <Ionicons name={iconInfo.name} size={20} color={iconInfo.color} />
                </View>

                <View style={styles.textContent}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.title, !item.isRead && styles.unreadTitle]}>
                      {item.title}
                    </Text>
                    {!item.isRead && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.message}>{item.message}</Text>
                  <View style={styles.footerRow}>
                    <Text style={styles.time}>{formatDate(item.createdAt)}</Text>
                    {(item.type === 'order' || item.type === 'service' || item.type === 'dealer') && (
                      <Text style={styles.viewLink}>View details →</Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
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
  noticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  noticeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noticeText: {
    ...Typography.captionBold,
    color: '#1E40AF',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  markAllText: {
    ...Typography.tiny,
    fontWeight: '700',
    color: Colors.primary,
  },
  list: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  notificationCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    marginBottom: Spacing.xs,
  },
  unreadCard: {
    backgroundColor: '#FAFDFE',
    borderColor: '#BAE6FD',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  textContent: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    ...Typography.bodyBold,
    color: Colors.text,
    flex: 1,
  },
  unreadTitle: {
    color: Colors.primary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginLeft: 6,
  },
  message: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  time: {
    ...Typography.tiny,
    color: Colors.textMuted,
  },
  viewLink: {
    ...Typography.tiny,
    color: Colors.primary,
    fontWeight: '600',
  },
});
