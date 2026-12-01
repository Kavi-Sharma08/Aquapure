import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing } from '../../constants/theme';

function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default function RazorpayCheckoutModal({
  visible,
  orderConfig,
  prefill,
  onSuccess,
  onCancel,
  onFailure,
}) {
  const [webLoading, setWebLoading] = useState(true);

  useEffect(() => {
    if (visible) {
      setWebLoading(true);
    }
  }, [visible, orderConfig?.razorpayOrderId]);

  const prefillName = prefill?.name || '';
  const prefillEmail = prefill?.email || '';
  const prefillContact = prefill?.contact || '';

  const checkoutHtml = useMemo(() => {
    if (!orderConfig) return '';

    const options = {
      key: orderConfig.keyId,
      amount: orderConfig.amount,
      currency: orderConfig.currency || 'INR',
      name: orderConfig.merchantName || 'AquaPure',
      description: orderConfig.description || 'AquaPure Order Payment',
      order_id: orderConfig.razorpayOrderId,
      prefill: {
        name: prefillName,
        email: prefillEmail,
        contact: prefillContact,
      },
      theme: {
        color: '#1677E8',
      },
    };

    const serializedOptions = JSON.stringify(options);

    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>${escapeHtmlAttr(options.name)} Checkout</title>
    <style>
      body {
        margin: 0;
        padding: 24px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: #F8FAFC;
        color: #1E293B;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 85vh;
        text-align: center;
      }
      .card {
        background: #FFFFFF;
        border-radius: 14px;
        padding: 24px;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.08);
        max-width: 340px;
        width: 100%;
      }
      .title { font-size: 18px; font-weight: 700; margin-bottom: 8px; }
      .sub { font-size: 14px; color: #64748B; margin-bottom: 16px; }
      .btn {
        background: #1677E8;
        color: #FFFFFF;
        border: none;
        border-radius: 10px;
        padding: 12px 20px;
        font-size: 15px;
        font-weight: 600;
        cursor: pointer;
        width: 100%;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="title">AquaPure Secure Payment</div>
      <div class="sub">Opening Razorpay Test Checkout...</div>
      <button class="btn" onclick="openRazorpay()">Tap to Open Razorpay</button>
    </div>
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
    <script>
      function postToApp(data) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(data));
        }
      }

      function openRazorpay() {
        try {
          if (typeof Razorpay === 'undefined') {
            postToApp({
              type: 'FAILED',
              error: { description: 'Failed to load Razorpay Checkout SDK. Check internet connection.' }
            });
            return;
          }

          var lastFailureError = null;
          var opts = ${serializedOptions};
          opts.handler = function (response) {
            lastFailureError = null;
            postToApp({ type: 'SUCCESS', payload: response });
          };
          opts.modal = {
            ondismiss: function () {
              if (lastFailureError) {
                postToApp({ type: 'FAILED', error: lastFailureError });
              } else {
                postToApp({ type: 'CANCELLED' });
              }
            }
          };

          var rzp = new Razorpay(opts);
          rzp.on('payment.failed', function (response) {
            // Keep Razorpay Checkout open so the user can pick another method
            // (e.g., Card or Netbanking) instead of being kicked back out.
            // If they close the modal afterwards, ondismiss will report FAILED.
            lastFailureError = (response && response.error) || { description: 'Payment failed' };
          });
          rzp.open();
        } catch (err) {
          postToApp({
            type: 'FAILED',
            error: { description: err && err.message ? err.message : 'Unable to launch Razorpay' }
          });
        }
      }

      window.onload = function () {
        setTimeout(openRazorpay, 250);
      };
    </script>
  </body>
</html>`;
  }, [orderConfig, prefillName, prefillEmail, prefillContact]);

  const handleMessage = event => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'SUCCESS' && data.payload) {
        onSuccess?.(data.payload);
      } else if (data.type === 'CANCELLED') {
        onCancel?.();
      } else if (data.type === 'FAILED') {
        onFailure?.(data.error || { description: 'Payment failed' });
      }
    } catch (err) {
      console.warn('Invalid message from Razorpay WebView:', err);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="shield-checkmark" size={20} color={Colors.primary} />
            <Text style={styles.headerTitle}>AquaPure Razorpay Checkout</Text>
          </View>
          <TouchableOpacity onPress={onCancel} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {webLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading Razorpay Test Mode...</Text>
          </View>
        )}

        {orderConfig ? (
          <WebView
            originWhitelist={['*']}
            source={{ html: checkoutHtml, baseUrl: 'https://checkout.razorpay.com' }}
            onMessage={handleMessage}
            onLoadEnd={() => setWebLoading(false)}
            onShouldStartLoadWithRequest={request => {
              const url = request?.url || '';
              if (
                url.startsWith('http://') ||
                url.startsWith('https://') ||
                url.startsWith('about:blank') ||
                url.startsWith('data:')
              ) {
                return true;
              }
              // Block upi://, intent://, tez://, phonepe:// etc. inside WebView
              // and guide the user to a method that works in Test Mode WebView.
              Alert.alert(
                'Use Card, Netbanking, or UPI ID',
                'External UPI apps cannot open inside Test Mode WebView. Please choose Card (4111 1111 1111 1111), Netbanking, or UPI ID (success@razorpay).'
              );
              return false;
            }}
            onError={syntheticEvent => {
              const { nativeEvent } = syntheticEvent || {};
              const desc = nativeEvent?.description || '';
              const url = nativeEvent?.url || '';
              setWebLoading(false);
              // Ignore non-http scheme errors (upi://, intent://)
              if (
                desc.includes('ERR_UNKNOWN_URL_SCHEME') ||
                (url && !url.startsWith('http') && !url.startsWith('about:'))
              ) {
                return;
              }
              onFailure?.({
                description: desc || 'Network error while loading Razorpay Checkout.',
              });
            }}
            javaScriptEnabled
            domStorageEnabled
            javaScriptCanOpenWindowsAutomatically
            setSupportMultipleWindows={false}
            mixedContentMode="always"
            style={styles.webview}
          />
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  closeBtn: {
    padding: 4,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 56,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  webview: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
});
