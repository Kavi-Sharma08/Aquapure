import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Search } from 'lucide-react';
import { db } from '../config/firebase';
import Pagination from '../components/ui/Pagination';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import { formatCurrency, formatDate, getTimestampMillis } from '../utils/formatters';

const PAGE_SIZE = 10;

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const q = query(collection(db, 'users'), where('role', '==', 'customer'));
    const unsubUsers = onSnapshot(
      q,
      snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setCustomers(list);
        setLoading(false);
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      snap => setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      () => {}
    );

    return () => {
      unsubUsers();
      unsubOrders();
    };
  }, []);

  const orderStatsByUser = useMemo(() => {
    const map = new Map();
    for (const o of orders) {
      if (!o.userId) continue;
      const prev = map.get(o.userId) || { count: 0, spent: 0 };
      prev.count += 1;
      if (o.orderStatus !== 'cancelled') {
        prev.spent += Number(o.totalAmount || 0);
      }
      map.set(o.userId, prev);
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(c => {
      if (!q) return true;
      const addr = typeof c.address === 'string' ? c.address : c.address?.fullAddress || '';
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        addr.toLowerCase().includes(q)
      );
    });
  }, [customers, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (loading) return <LoadingState label="Loading customers..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      <div className="ap-card p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="text-xs font-medium text-gray-600 px-1">
          <span className="font-semibold text-gray-900 tabular-nums">{customers.length}</span>{' '}
          registered customers
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, phone, address..."
            className="ap-input pl-9"
          />
        </div>
      </div>

      <div className="ap-card overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No customers found"
            subtitle="Registered retail customers appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-medium text-gray-500">
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Contact</th>
                  <th className="py-2.5 px-4">Address</th>
                  <th className="py-2.5 px-4 text-right">Orders</th>
                  <th className="py-2.5 px-4 text-right">Total Spent</th>
                  <th className="py-2.5 px-4">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {paginated.map(customer => {
                  const stats = orderStatsByUser.get(customer.id) || { count: 0, spent: 0 };
                  const addr =
                    typeof customer.address === 'string'
                      ? customer.address
                      : customer.address?.fullAddress || '—';
                  return (
                    <tr key={customer.id} className="hover:bg-gray-50/60">
                      <td className="py-3 px-4 font-medium text-gray-900">
                        {customer.name || 'Unnamed Customer'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs text-gray-700">{customer.email || '—'}</div>
                        {customer.phone && (
                          <div className="text-xs text-gray-500 tabular-nums">{customer.phone}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-xs text-xs text-gray-600">
                        <span className="line-clamp-2">{addr}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-gray-800 tabular-nums">
                        {stats.count}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-gray-900 tabular-nums">
                        {formatCurrency(stats.spent)}
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                        {formatDate(customer.createdAt)}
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
    </div>
  );
}
