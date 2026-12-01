import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  updateDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { Search, Eye } from 'lucide-react';
import { db } from '../config/firebase';
import { ORDER_STATUSES } from '../constants/categories';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import OrderDetailModal from '../components/orders/OrderDetailModal';
import { dispatchAdminNotification } from '../services/notificationApi';
import { formatCurrency, formatDate, getTimestampMillis } from '../utils/formatters';

const PAGE_SIZE = 10;

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const { showToast } = useToast();

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'orders'),
      snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setOrders(list);
        setLoading(false);
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(order => {
      if (statusFilter !== 'all' && order.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'all' && (order.paymentStatus || 'pending') !== paymentFilter) return false;
      if (roleFilter !== 'all' && (order.userRole || 'customer') !== roleFilter) return false;

      if (q) {
        const match =
          (order.orderNumber || '').toLowerCase().includes(q) ||
          (order.id || '').toLowerCase().includes(q) ||
          (order.customerName || '').toLowerCase().includes(q) ||
          (order.customerEmail || '').toLowerCase().includes(q) ||
          (order.customerPhone || '').toLowerCase().includes(q) ||
          (order.razorpayPaymentId || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, paymentFilter, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleUpdateOrderStatus = async (order, nextStatus) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        orderStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });

      if (order.userId) {
        try {
          await addDoc(collection(db, 'notifications'), {
            userId: order.userId,
            title: `Order #${order.orderNumber || order.id.slice(0, 8)} Updated`,
            message: `Your order status is now ${nextStatus.replace(/_/g, ' ').toUpperCase()}.`,
            type: 'order',
            orderId: order.id,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        } catch (notifErr) {
          console.warn('Order status notification skipped:', notifErr.message);
        }

        const orderNo = order.orderNumber || order.id.slice(0, 8);
        const readableStatus = nextStatus.replace(/_/g, ' ').toUpperCase();
        dispatchAdminNotification({
          eventType: 'order_status',
          eventKey: `order_status_${order.id}_${nextStatus}`,
          targetUserId: order.userId,
          title: `Order #${orderNo} Updated`,
          body: `Your order status is now ${readableStatus}.`,
          smsMessage: `AquaPure: Order #${orderNo} status updated to ${readableStatus}.`,
          data: { type: 'order', orderId: order.id, orderNumber: orderNo },
          templateParams: { order_number: orderNo, order_status: readableStatus },
          channels: ['push', 'email', 'sms'],
        });
      }

      showToast(`Order #${order.orderNumber || order.id.slice(0, 8)} marked as ${nextStatus}`);
    } catch (err) {
      showToast(err.message || 'Failed to update order status', 'error');
      throw err;
    }
  };

  if (loading) return <LoadingState label="Loading orders..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone, payment ID..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          <option value="all">All Order Statuses</option>
          {ORDER_STATUSES.map(st => (
            <option key={st.value} value={st.value}>
              {st.label}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={e => setPaymentFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          <option value="all">All Payment Statuses</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
        </select>

        <select
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          <option value="all">Customer & Dealer</option>
          <option value="customer">Customers Only</option>
          <option value="dealer">Dealers Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No orders found"
            subtitle="Try clearing your search or status filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Customer / Dealer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Order Status</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginated.map(order => {
                  const isRazorpay = String(order.paymentMethod || '').toLowerCase() === 'razorpay';
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          #{order.orderNumber || order.id.slice(0, 8)}
                        </div>
                        <div className="text-xs text-slate-500">{formatDate(order.createdAt, true)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{order.customerName}</span>
                          <StatusBadge status={order.userRole || 'customer'} />
                        </div>
                        <div className="text-xs text-slate-500">{order.customerPhone || order.customerEmail}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {order.itemCount || order.items?.length || 0} units
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(order.totalAmount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold uppercase text-slate-700">
                            {isRazorpay ? 'Razorpay' : order.paymentMethod || 'COD'}
                          </span>
                          <StatusBadge status={order.paymentStatus || 'pending'} />
                        </div>
                        {order.razorpayPaymentId && (
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {order.razorpayPaymentId}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={order.orderStatus} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      <OrderDetailModal
        key={selectedOrder?.id || 'none'}
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onUpdateStatus={handleUpdateOrderStatus}
      />
    </div>
  );
}
