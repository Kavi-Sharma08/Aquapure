import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, BorderRadius, Spacing } from '../../constants/theme';

export default function Badge({
  label,
  variant = 'info', // 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'dealer'
  size = 'medium',
  style,
}) {
  const getColors = () => {
    switch (variant) {
      case 'success':
        return { bg: Colors.successLight, text: Colors.success };
      case 'warning':
        return { bg: Colors.warningLight, text: Colors.warning };
      case 'danger':
        return { bg: Colors.dangerLight, text: Colors.danger };
      case 'primary':
        return { bg: Colors.primaryLight, text: Colors.primary };
      case 'dealer':
        return { bg: '#EDE9FE', text: '#7C3AED' };
      default:
        return { bg: Colors.borderLight, text: Colors.textSecondary };
    }
  };

  const { bg, text } = getColors();

  return (
    <View style={[styles.badge, { backgroundColor: bg }, size === 'small' && styles.smallBadge, style]}>
      <Text style={[styles.text, { color: text }, size === 'small' && styles.smallText]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
  },
  smallBadge: {
    paddingHorizontal: Spacing.xs + 2,
    paddingVertical: 2,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  smallText: {
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 14,
  },
});
