import { Modal, View, Text, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

export type RazorpayOrder = { orderId: string; keyId: string; amountPaise: number; label: string };
export type RazorpayResult =
  | { kind: "success"; paymentId: string; orderId: string; signature: string }
  | { kind: "dismiss" }
  | { kind: "error"; message: string };

/**
 * Razorpay's web checkout inside a WebView, reporting back one result.
 * A failed card attempt is handled by Razorpay's own retry screen, so only
 * success, dismissal, or a failure to open closes this.
 */
export function RazorpayCheckout({
  order,
  prefill,
  onResult,
}: {
  order: RazorpayOrder | null;
  prefill?: { email?: string; contact?: string; name?: string };
  onResult: (r: RazorpayResult) => void;
}) {
  if (!order) return null;
  const options = {
    key: order.keyId,
    amount: String(order.amountPaise),
    currency: "INR",
    name: "StayGrid",
    description: order.label,
    order_id: order.orderId,
    prefill: prefill || {},
    theme: { color: "#10B981" },
  };
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0F172A;font-family:system-ui,sans-serif;color:#F8FAFC">
<p>Opening secure payment…</p>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  function send(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  setTimeout(function(){
    try {
      var o = ${JSON.stringify(options)};
      o.handler = function(r){ send({ event: 'payment_success', data: r }); };
      o.modal = { ondismiss: function(){ send({ event: 'payment_dismiss' }); } };
      var rzp = new Razorpay(o);
      rzp.open();
    } catch (e) { send({ event: 'open_failed', message: 'Could not open the payment window' }); }
  }, 300);
</script></body></html>`;

  return (
    <Modal visible animationType="slide" onRequestClose={() => onResult({ kind: "dismiss" })}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#0F172A" }}>
        <WebView
          originWhitelist={["*"]}
          source={{ html }}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0F172A" }}>
              <ActivityIndicator color="#10B981" />
              <Text style={{ color: "#94A3B8", marginTop: 8 }}>Opening secure payment…</Text>
            </View>
          )}
          onMessage={(e) => {
            try {
              const m = JSON.parse(e.nativeEvent.data);
              if (m.event === "payment_success") {
                const d = m.data || {};
                if (!d.razorpay_payment_id || !d.razorpay_order_id || !d.razorpay_signature) {
                  onResult({ kind: "error", message: "Payment details were incomplete." });
                } else {
                  onResult({ kind: "success", paymentId: d.razorpay_payment_id, orderId: d.razorpay_order_id, signature: d.razorpay_signature });
                }
              } else if (m.event === "open_failed") {
                onResult({ kind: "error", message: m.message || "Payment failed" });
              } else {
                onResult({ kind: "dismiss" });
              }
            } catch {
              onResult({ kind: "error", message: "Unexpected response from payment window" });
            }
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}
