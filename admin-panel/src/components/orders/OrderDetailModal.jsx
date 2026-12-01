import { useState } from 'react';
import { X, CreditCard, MapPin, Phone, Mail, ShieldCheck, Package } from 'lucide-react';
import { ORDER_STATUSES } from '../../constants/categories';
import StatusBadge from '../ui/StatusBadge';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function OrderDetailModal({ order, onClose, onUpdateStatus }) {
  const [status, setStatus] = useState(order?.orderStatus || 'confirmed');
  const [updating, setUpdating] = useState(false);

  if (!order) return null;

  const isRazorpay = String(order.paymentMethod || '').toLowerCase() === 'razorpay';
  const deliveryFee = order.deliveryCharges ?? order.deliveryCharge ?? 0;

  const handleSaveStatus = async () => {
    if (status === order.orderStatus) return;
    setUpdating(true);
    try {
      await onUpdateStatus(order, status);
      onClose();
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full my-8 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-lg font-bold text-slate-900">
                Order #{order.orderNumber || order.id.slice(0, 8)}
              </h3>
              <StatusBadge status={order.userRole || 'customer'} />
              <StatusBadge status={order.orderStatus} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Placed on {formatDate(order.createdAt, true)} • Doc ID: {order.id}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Customer & Payment Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {order.userRole === 'dealer' ? 'Dealer Details' : 'Customer Details'}
              </h4>
              <p className="text-sm font-bold text-slate-900">{order.customerName || '—'}</p>
              {order.customerPhone && (
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{order.customerPhone}</span>
                </div>
              )}
              {order.customerEmail && (
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{order.customerEmail}</span>
                </div>
              )}
              <div className="flex items-start gap-2 text-xs text-slate-600 pt-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                <span>
                  {typeof order.deliveryAddress === 'string'
                    ? order.deliveryAddress
                    : order.deliveryAddress?.fullAddress || 'No address provided'}
                </span>
              </div>
              {order.notes && (
                <p className="text-xs text-slate-500 italic pt-1">Note: {order.notes}</p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Payment Information
              </h4>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                  Method
                </span>
                <span className="text-xs font-bold text-slate-900 uppercase">
                  {isRazorpay ? 'Razorpay' : order.paymentMethod || 'COD'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Payment Status</span>
                <StatusBadge status={order.paymentStatus || 'pending'} />
              </div>
              {order.razorpayPaymentId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600">Razorpay Payment ID</span>
                  <span className="text-xs font-mono text-slate-900">
                    {order.razorpayPaymentId}
                  </span>
                </div>
              )}
              {order.razorpayOrderId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600">Razorpay Order ID</span>
                  <span className="text-xs font-mono text-slate-700">{order.razorpayOrderId}</span>
                </div>
              )}
              {order.razorpaySignatureVerified && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium pt-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Server-side HMAC signature verified</span>
                </div>
              )}
            </div>
          </div>

          {/* Items */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Package className="w-4 h-4 text-sky-600" />
              <span>Ordered Items ({order.items?.length || 0})</span>
            </div>
            <div className="divide-y divide-slate-100">
              {(order.items || []).map((item, idx) => (
                <div key={`${item.productId}_${idx}`} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.name || item.productName}
                    </div>
                    <div className="text-xs text-slate-500">
                      Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                    </div>
                  </div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                    {formatCurrency(item.itemTotal ?? item.subtotal ?? item.unitPrice * item.quantity)}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200 space-y-1 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charges</span>
                <span className="tabular-nums">
                  {deliveryFee === 0 ? 'FREE' : formatCurrency(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>Order Total</span>
                <span className="text-sky-700 tabular-nums">{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Update Order Status */}
          <div className="p-4 rounded-xl border border-slate-200 bg-sky-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Update Fulfillment Status</h4>
              <p className="text-xs text-slate-500">
                Updates reflect immediately in the customer/dealer mobile app.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {ORDER_STATUSES.map(st => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSaveStatus}
                disabled={updating || status === order.orderStatus}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {updating ? 'Saving...' : 'Update'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
