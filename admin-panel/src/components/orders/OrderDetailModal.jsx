import { useState } from 'react';
import { X, CreditCard, MapPin, Phone, Mail, ShieldCheck } from 'lucide-react';
import { ORDER_STATUSES } from '../../constants/categories';
import StatusBadge from '../ui/StatusBadge';
import Button from '../ui/Button';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-2xl w-full my-8 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-gray-900">
                Order #{order.orderNumber || order.id.slice(0, 8)}
              </h3>
              <StatusBadge status={order.userRole || 'customer'} />
              <StatusBadge status={order.orderStatus} />
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {formatDate(order.createdAt, true)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200 space-y-1.5">
              <div className="text-[11px] font-medium text-gray-500">
                {order.userRole === 'dealer' ? 'Dealer' : 'Customer'}
              </div>
              <p className="text-sm font-semibold text-gray-900">{order.customerName || '—'}</p>
              {order.customerPhone && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                  <span>{order.customerPhone}</span>
                </div>
              )}
              {order.customerEmail && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Mail className="w-3.5 h-3.5 text-gray-400" />
                  <span>{order.customerEmail}</span>
                </div>
              )}
              <div className="flex items-start gap-2 text-xs text-gray-600 pt-1">
                <MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
                <span>
                  {typeof order.deliveryAddress === 'string'
                    ? order.deliveryAddress
                    : order.deliveryAddress?.fullAddress || '—'}
                </span>
              </div>
              {order.notes && (
                <p className="text-xs text-gray-500 pt-1">Note: {order.notes}</p>
              )}
            </div>

            <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200 space-y-2">
              <div className="text-[11px] font-medium text-gray-500">Payment</div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-600 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-gray-400" />
                  Method
                </span>
                <span className="font-semibold text-gray-900 uppercase">
                  {isRazorpay ? 'Razorpay' : order.paymentMethod || 'COD'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-600">Status</span>
                <StatusBadge status={order.paymentStatus || 'pending'} />
              </div>
              {order.razorpayPaymentId && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-600">Payment ID</span>
                  <span className="font-mono text-gray-900">{order.razorpayPaymentId}</span>
                </div>
              )}
              {order.razorpayOrderId && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-600">Razorpay Order</span>
                  <span className="font-mono text-gray-700">{order.razorpayOrderId}</span>
                </div>
              )}
              {order.razorpaySignatureVerified && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium pt-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Signature verified</span>
                </div>
              )}
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-600">
              Items ({order.items?.length || 0})
            </div>
            <div className="divide-y divide-gray-100">
              {(order.items || []).map((item, idx) => (
                <div
                  key={`${item.productId}_${idx}`}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">
                      {item.name || item.productName}
                    </div>
                    <div className="text-xs text-gray-500">
                      {item.quantity} × {formatCurrency(item.unitPrice)}
                    </div>
                  </div>
                  <div className="text-sm font-medium text-gray-900 tabular-nums shrink-0">
                    {formatCurrency(
                      item.itemTotal ?? item.subtotal ?? item.unitPrice * item.quantity
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-200 space-y-1 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Delivery</span>
                <span className="tabular-nums">
                  {deliveryFee === 0 ? 'Free' : formatCurrency(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-gray-900 pt-1.5 border-t border-gray-200">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-medium text-gray-700">Fulfillment Status</span>
            <div className="flex items-center gap-2">
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="ap-input sm:w-44"
              >
                {ORDER_STATUSES.map(st => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
              <Button
                size="md"
                onClick={handleSaveStatus}
                disabled={updating || status === order.orderStatus}
              >
                {updating ? 'Saving...' : 'Update'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
