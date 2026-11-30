import React from 'react';
import { Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Colors, Spacing, BorderRadius, Shadows } from '../../constants/theme';

export default function CategoryCard({ category, isSelected = false, onPress, style }) {
  if (!category) return null;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.card,
        Shadows.sm,
        isSelected && styles.selectedCard,
        style,
      ]}
    >
      <Image source={{ uri: category.image }} style={styles.image} resizeMode="cover" />
      <Text
        style={[styles.name, isSelected && styles.selectedName]}
        numberOfLines={2}
      >
        {category.name}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 100,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    marginRight: Spacing.md,
  },
  selectedCard: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  image: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: Spacing.xs,
    backgroundColor: '#F1F5F9',
  },
  name: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    color: Colors.text,
    textAlign: 'center',
    marginTop: 2,
  },
  selectedName: {
    color: Colors.primary,
  },
});
