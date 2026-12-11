import Ionicons from '@/components/Icon';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type { ShouldStartLoadRequest, WebViewMessageEvent } from 'react-native-webview/lib/WebViewTypes';

const CHECKOUT_BASE_URL = 'https://api.connectguru.in';
const UPI_INTENT_SCHEMES = new Set(['upi:', 'tez:', 'phonepe:', 'paytmmp:', 'gpay:', 'bhim:']);

/** Serialize JSON for inline <script> injection without allowing </script> breakout. */
function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function isAllowedTopHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'api.connectguru.in' || host === 'razorpay.com' || host.endsWith('.razorpay.com');
}

function parseUrlSafe(rawUrl?: string | null): URL | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl);
  } catch {
    return null;
  }
}

export type RazorpaySuccessData = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

export type RazorpayCheckoutOptions = {
  keyId: string;
  orderId: string;
  amountInPaise: number;
  currency: string;
  planName: string;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
};

type Props = {
  visible: boolean;
  options: RazorpayCheckoutOptions | null;
  onSuccess: (data: RazorpaySuccessData) => void;
  onCancel: () => void;
  onFailure: (errorMsg: string) => void;
};

export function RazorpayCheckoutModal({
  visible,
  options,
  onSuccess,
  onCancel,
  onFailure,
}: Props) {
  const [webViewLoading, setWebViewLoading] = useState(true);

  if (!visible || !options) return null;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>ConnectGuru Checkout</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: #F5F6F6;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      color: #000000;
      text-align: center;
      padding: 24px;
    }
    .card {
      background: #ffffff;
      border-radius: 16px;
      padding: 28px 24px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.06);
      max-width: 360px;
      width: 100%;
    }
    .spinner {
      border: 3.5px solid #F5F6F6;
      border-top: 3.5px solid #FF5B00;
      border-radius: 50%;
      width: 36px;
      height: 36px;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 16px auto;
    }
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    .title {
      font-size: 17px;
      font-weight: 700;
      color: #000000;
      margin-bottom: 6px;
    }
    .subtitle {
      font-size: 13px;
      color: #5E6466;
      line-height: 1.4;
    }
  </style>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body>
  <div class="card">
    <div class="spinner"></div>
    <div class="title">Opening Razorpay Checkout</div>
    <div class="subtitle">Please wait while we connect to secure payment gateway...</div>
  </div>

  <script>
    (function() {
      function sendToNative(type, data) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, data: data }));
        }
      }

      var checkoutOptions = {
        key: ${safeJson(options.keyId)},
        amount: ${safeJson(options.amountInPaise)},
        currency: ${safeJson(options.currency || 'INR')},
        name: "ConnectGuru",
        description: ${safeJson(options.description || `${options.planName} Plan`)},
        order_id: ${safeJson(options.orderId)},
        prefill: {
          name: ${safeJson(options.prefill?.name || '')},
          email: ${safeJson(options.prefill?.email || '')},
          contact: ${safeJson(options.prefill?.contact || '')}
        },
        theme: {
          color: "#FF5B00"
        },
        handler: function(response) {
          sendToNative("PAYMENT_SUCCESS", {
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature
          });
        },
        modal: {
          ondismiss: function() {
            sendToNative("PAYMENT_CANCELLED", {});
          }
        }
      };

      try {
        var rzp = new Razorpay(checkoutOptions);
        rzp.on('payment.failed', function(response) {
          var errorReason = (response && response.error && response.error.description) 
            || 'Payment failed at gateway';
          sendToNative("PAYMENT_FAILED", { message: errorReason });
        });
        rzp.open();
      } catch (err) {
        sendToNative("PAYMENT_FAILED", { message: err.message || 'Could not launch Razorpay' });
      }
    })();
  </script>
</body>
</html>
`;

  const handleShouldStartLoad = (request: ShouldStartLoadRequest): boolean => {
    const url = request.url ?? '';
    if (url === 'about:blank') return true;

    const parsed = parseUrlSafe(url);
    if (!parsed) return false;

    if (UPI_INTENT_SCHEMES.has(parsed.protocol)) {
      Linking.openURL(url).catch(() => {});
      return false;
    }

    if (parsed.protocol !== 'https:') return false;

    // Allow HTTPS subframes (e.g. Razorpay checkout / 3DS ACS), but lock top-level
    // navigation to our checkout base host and *.razorpay.com.
    if (request.isTopFrame === false) return true;
    return isAllowedTopHost(parsed.hostname);
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    const sender = parseUrlSafe(event.nativeEvent.url);
    if (!sender || sender.protocol !== 'https:' || !isAllowedTopHost(sender.hostname)) {
      return;
    }

    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'PAYMENT_SUCCESS') {
        const payload = msg.data;
        if (
          payload &&
          typeof payload.razorpay_payment_id === 'string' &&
          payload.razorpay_payment_id.length > 0 &&
          typeof payload.razorpay_order_id === 'string' &&
          payload.razorpay_order_id === options.orderId &&
          typeof payload.razorpay_signature === 'string' &&
          payload.razorpay_signature.length > 0
        ) {
          onSuccess(payload);
        } else {
          onFailure('Invalid payment response from checkout.');
        }
      } else if (msg.type === 'PAYMENT_CANCELLED') {
        onCancel();
      } else if (msg.type === 'PAYMENT_FAILED') {
        onFailure(typeof msg.data?.message === 'string' ? msg.data.message : 'Payment failed during checkout.');
      }
    } catch (e) {
      if (__DEV__) console.warn('[RazorpayCheckout] JSON parse error:', e);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onCancel}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header Bar */}
        <View style={styles.header}>
          <Pressable onPress={onCancel} style={styles.closeBtn} hitSlop={10}>
            <Ionicons name="close" size={17} color={'#000000'} />
          </Pressable>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Secure Checkout</Text>
            <Text style={styles.headerSub}>ConnectGuru • Razorpay</Text>
          </View>
          <View style={{ width: 32 }} />
        </View>

        {/* WebView Container */}
        <View style={styles.webviewWrapper}>
          <WebView
            originWhitelist={['https://*', 'about:blank']}
            source={{ html: htmlContent, baseUrl: CHECKOUT_BASE_URL }}
            onShouldStartLoadWithRequest={handleShouldStartLoad}
            onMessage={handleMessage}
            onLoadStart={() => setWebViewLoading(true)}
            onLoadEnd={() => setWebViewLoading(false)}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            allowFileAccess={false}
            allowUniversalAccessFromFileURLs={false}
            mixedContentMode="never"
            style={styles.webview}
            onError={(syntheticEvent) => {
              const { nativeEvent } = syntheticEvent;
              if (__DEV__) console.warn('[Razorpay WebView Error]', nativeEvent);
              onFailure('Failed to load payment checkout page.');
            }}
          />

          {webViewLoading && (
            <View style={styles.loaderOverlay}>
              <ActivityIndicator size="large" color="#FF5B00" />
              <Text style={styles.loadingText}>Initializing Payment...</Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F6F6',
    backgroundColor: '#FFFFFF',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: '#F5F6F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000000',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000000',
  },
  headerSub: {
    fontSize: 12,
    color: '#5E6466',
    marginTop: 1,
  },
  webviewWrapper: {
    flex: 1,
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: '#F5F6F6',
  },
  loaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#5E6466',
    fontWeight: '600',
  },
});
