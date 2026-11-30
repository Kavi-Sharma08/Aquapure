import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const CART_STORAGE_KEY = '@aquapure_cart_';

export function CartProvider({ children }) {
  const { user, role, isApprovedDealer } = useAuth();
  const [items, setItems] = useState([]);
  const [isCartLoading, setIsCartLoading] = useState(true);

  const cartStorageKey = user ? `${CART_STORAGE_KEY}${user.uid}` : '@aquapure_guest_cart';

  // Load cart from AsyncStorage / Firestore when user or role changes
  useEffect(() => {
    let isMounted = true;

    async function loadCart() {
      setIsCartLoading(true);
      try {
        // 1. Try local cache first for instant rendering
        const cached = await AsyncStorage.getItem(cartStorageKey);
        if (cached && isMounted) {
          setItems(JSON.parse(cached));
        }

        // 2. If authenticated, sync with Firestore carts/{uid}
        if (user) {
          const cartDocRef = doc(db, 'carts', user.uid);
          const snap = await getDoc(cartDocRef);
          if (snap.exists() && isMounted) {
            const data = snap.data();
            if (Array.isArray(data.items)) {
              setItems(data.items);
              await AsyncStorage.setItem(cartStorageKey, JSON.stringify(data.items));
            }
          }
        }
      } catch (err) {
        console.warn('Error loading cart:', err);
      } finally {
        if (isMounted) setIsCartLoading(false);
      }
    }

    loadCart();

    return () => {
      isMounted = false;
    };
  }, [user, cartStorageKey]);

  // Persist cart to local storage and sync to Firestore
  const persistCart = async newItems => {
    setItems(newItems);
    try {
      await AsyncStorage.setItem(cartStorageKey, JSON.stringify(newItems));
      if (user) {
        await setDoc(
          doc(db, 'carts', user.uid),
          {
            uid: user.uid,
            items: newItems,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('Error persisting cart:', err);
    }
  };

  // Add item to cart
  const addItem = (product, quantity = null) => {
    const isDealer = isApprovedDealer;
    const minQty = isDealer ? (product.minOrderQuantity || 5) : 1;
    const addQty = quantity !== null ? quantity : minQty;

    const existingIndex = items.findIndex(i => (i.productId || i.id) === (product.id || product.productId));

    let updated;
    if (existingIndex > -1) {
      updated = [...items];
      updated[existingIndex].quantity = (updated[existingIndex].quantity || 0) + addQty;
    } else {
      updated = [
        ...items,
        {
          productId: product.id,
          id: product.id,
          name: product.name,
          brand: product.brand || 'AquaPure',
          category: product.category,
          imageUrl: product.imageUrl,
          retailPrice: product.retailPrice,
          discountPrice: product.discountPrice || product.retailPrice,
          wholesalePrice: product.wholesalePrice || product.retailPrice,
          minOrderQuantity: product.minOrderQuantity || 1,
          stock: product.stock,
          quantity: addQty,
        },
      ];
    }
    persistCart(updated);
  };

  // Update quantity of an item
  const updateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }

    const updated = items.map(item => {
      if ((item.productId || item.id) === productId) {
        return { ...item, quantity };
      }
      return item;
    });
    persistCart(updated);
  };

  // Remove item from cart
  const removeItem = productId => {
    const updated = items.filter(i => (i.productId || i.id) !== productId);
    persistCart(updated);
  };

  // Clear entire cart
  const clearCart = async () => {
    await persistCart([]);
  };

  // Price calculations
  const isDealer = isApprovedDealer;
  const subtotal = items.reduce((acc, item) => {
    const unitPrice = isDealer
      ? (item.wholesalePrice || item.retailPrice)
      : (item.discountPrice || item.retailPrice);
    return acc + unitPrice * (item.quantity || 1);
  }, 0);

  const deliveryCharges = items.length === 0 ? 0 : (isDealer ? 0 : (subtotal >= 1000 ? 0 : 99));
  const totalAmount = subtotal + deliveryCharges;
  const totalItemCount = items.reduce((acc, item) => acc + (item.quantity || 1), 0);

  const value = {
    items,
    isCartLoading,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    subtotal,
    deliveryCharges,
    totalAmount,
    totalItemCount,
    isDealer,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
