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
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/notificationService';
import Header from '../../components/common/Header';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../../constants/theme';

export default function NotificationsScreen() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const data = await notificationService.getUserNotifications(user.uid);
      setNotifications(data);
    } catch (e) {
      console.error('Error fetching notifications:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handlePressNotification = async item => {
    if (!item.isRead) {
      await notificationService.markAsRead(item.id);
      setNotifications(prev =>
        prev.map(n => (n.id === item.id ? { ...n, isRead: true } : n))
      );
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

      {/* Architecture Notice */}
      <View style={styles.noticeBar}>
        <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
        <Text style={styles.noticeText}>
          Notifications are synchronized in real-time with Firestore. Push notification delivery prepared for background devices.
        </Text>
      </View>

      {loading ? (
        <LoadingSpinner message="Loading updates..." fullScreen />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="No notifications yet"
          description="You will receive alerts here when your orders are shipped or service visits are scheduled."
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
                  <Text style={styles.time}>{formatDate(item.createdAt)}</Text>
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
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  noticeText: {
    ...Typography.tiny,
    color: '#1E40AF',
    flex: 1,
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
  time: {
    ...Typography.tiny,
    color: Colors.textMuted,
    marginTop: 4,
  },
});
