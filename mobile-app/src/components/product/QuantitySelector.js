import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';

export default function QuantitySelector({
  quantity,
  onQuantityChange,
  min = 1,
  max = 999,
  step = 1,
  size = 'medium',
}) {
  const handleDecrement = () => {
    if (quantity - step >= min) {
      onQuantityChange(quantity - step);
    }
  };

  const handleIncrement = () => {
    if (quantity + step <= max) {
      onQuantityChange(quantity + step);
    }
  };

  const isSmall = size === 'small';

  return (
    <View style={[styles.container, isSmall && styles.smallContainer]}>
      <TouchableOpacity
        onPress={handleDecrement}
        disabled={quantity <= min}
        style={[styles.button, isSmall && styles.smallButton, quantity <= min && styles.buttonDisabled]}
      >
        <Ionicons
          name="remove"
          size={isSmall ? 14 : 18}
          color={quantity <= min ? Colors.textMuted : Colors.primary}
        />
      </TouchableOpacity>

      <View style={[styles.display, isSmall && styles.smallDisplay]}>
        <Text style={[styles.text, isSmall && styles.smallText]}>{quantity}</Text>
      </View>

      <TouchableOpacity
        onPress={handleIncrement}
        disabled={quantity >= max}
        style={[styles.button, isSmall && styles.smallButton, quantity >= max && styles.buttonDisabled]}
      >
        <Ionicons
          name="add"
          size={isSmall ? 14 : 18}
          color={quantity >= max ? Colors.textMuted : Colors.primary}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignSelf: 'flex-start',
  },
  smallContainer: {
    borderRadius: BorderRadius.sm,
  },
  button: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.sm,
    margin: 2,
  },
  smallButton: {
    width: 26,
    height: 26,
    margin: 1,
  },
  buttonDisabled: {
    backgroundColor: 'transparent',
  },
  display: {
    minWidth: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  smallDisplay: {
    minWidth: 28,
  },
  text: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  smallText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
});
