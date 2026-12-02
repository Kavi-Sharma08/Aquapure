import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ShoppingCart,
  IndianRupee,
  Clock,
  Users,
  Building2,
  FileClock,
  Wrench,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { db } from '../config/firebase';
import StatusBadge from '../components/ui/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import { formatCurrency, formatDate, getTimestampMillis } from '../utils/formatters';
import { SERVICE_TYPE_LABELS } from '../constants/categories';

const CHART_PALETTE = ['#0F3D5E', '#1D6FA5', '#0D9488', '#D97706', '#64748B', '#DC2626'];

export default function DashboardPage() {
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [services, setServices] = useState([]);
  const [dealerApps, setDealerApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4) setLoading(false);
    };

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      snap => {
        setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        markLoaded();
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      snap => {
        setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        markLoaded();
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );

    const unsubServices = onSnapshot(
      collection(db, 'services'),
      snap => {
        setServices(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        markLoaded();
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );

    const unsubApps = onSnapshot(
      collection(db, 'dealerApplications'),
      snap => {
        setDealerApps(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        markLoaded();
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => {
      unsubOrders();
      unsubUsers();
      unsubServices();
      unsubApps();
    };
  }, []);

  const stats = useMemo(() => {
    const activeOrders = orders.filter(o => o.orderStatus !== 'cancelled');
    const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const pendingOrders = orders.filter(o =>
      ['pending', 'confirmed', 'processing'].includes(o.orderStatus)
    ).length;

    const customers = users.filter(u => u.role === 'customer');
    const dealers = users.filter(u => u.role === 'dealer');
    const pendingDealerUsers = dealers.filter(d => (d.approvalStatus || 'pending') === 'pending').length;
    const pendingAppsCollection = dealerApps.filter(a => a.status === 'pending').length;
    const pendingDealers = Math.max(pendingDealerUsers, pendingAppsCollection);
    const openServices = services.filter(s =>
      ['pending', 'accepted', 'in_progress', 'scheduled', 'technician_assigned'].includes(s.status)
    ).length;

    return {
      totalOrders: orders.length,
      totalRevenue,
      pendingOrders,
      totalCustomers: customers.length,
      totalDealers: dealers.length,
      pendingDealers,
      openServices,
    };
  }, [orders, users, services, dealerApps]);

  const monthlyRevenueData = useMemo(() => {
    const map = new Map();
    const sorted = [...orders]
      .filter(o => o.orderStatus !== 'cancelled')
      .sort((a, b) => getTimestampMillis(a.createdAt) - getTimestampMillis(b.createdAt));

    for (const order of sorted) {
      const ms = getTimestampMillis(order.createdAt);
      const date = ms ? new Date(ms) : new Date();
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const label = date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const prev = map.get(key) || { month: label, revenue: 0, orders: 0 };
      prev.revenue += Number(order.totalAmount || 0);
      prev.orders += 1;
      map.set(key, prev);
    }
    return Array.from(map.values());
  }, [orders]);

  const ordersByStatusData = useMemo(() => {
    const counts = {};
    for (const o of orders) {
      const st = o.orderStatus || 'pending';
      counts[st] = (counts[st] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({
      name: name.replace(/\b\w/g, c => c.toUpperCase()),
      value,
    }));
  }, [orders]);

  const customerVsDealerData = useMemo(() => {
    let customerOrders = 0;
    let dealerOrders = 0;
    let customerRevenue = 0;
    let dealerRevenue = 0;

    for (const o of orders) {
      const isDealer = o.userRole === 'dealer';
      const amt = o.orderStatus !== 'cancelled' ? Number(o.totalAmount || 0) : 0;
      if (isDealer) {
        dealerOrders += 1;
        dealerRevenue += amt;
      } else {
        customerOrders += 1;
        customerRevenue += amt;
      }
    }

    return [
      { segment: 'Retail (Customers)', orders: customerOrders, revenue: customerRevenue },
      { segment: 'Wholesale (Dealers)', orders: dealerOrders, revenue: dealerRevenue },
    ];
  }, [orders]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt))
        .slice(0, 5),
    [orders]
  );

  const recentServices = useMemo(
    () =>
      [...services]
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt))
        .slice(0, 5),
    [services]
  );

  const pendingDealerList = useMemo(
    () =>
      users
        .filter(u => u.role === 'dealer' && (u.approvalStatus || 'pending') === 'pending')
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt))
        .slice(0, 5),
    [users]
  );

  if (loading) return <LoadingState label="Loading operations data..." />;
  if (error) return <ErrorState message={error} />;

  const primaryKpis = [
    { label: 'Total Orders', value: stats.totalOrders, icon: ShoppingCart },
    { label: 'Total Revenue', value: formatCurrency(stats.totalRevenue), icon: IndianRupee },
    { label: 'Pending Orders', value: stats.pendingOrders, icon: Clock },
    { label: 'Total Customers', value: stats.totalCustomers, icon: Users },
  ];

  const secondaryKpis = [
    { label: 'Registered Dealers', value: stats.totalDealers, icon: Building2 },
    { label: 'Pending Dealer Applications', value: stats.pendingDealers, icon: FileClock },
    { label: 'Open Service Requests', value: stats.openServices, icon: Wrench },
  ];

  return (
    <div className="space-y-5">
      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {primaryKpis.map(card => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="ap-card p-4 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500">{card.label}</p>
                <p className="mt-1.5 text-2xl font-semibold text-gray-900 tabular-nums tracking-tight">
                  {card.value}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-gray-100 text-gray-500">
                <Icon className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Network & Service KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {secondaryKpis.map(card => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="ap-card p-4 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500">{card.label}</p>
                <p className="mt-1.5 text-xl font-semibold text-gray-900 tabular-nums tracking-tight">
                  {card.value}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-gray-100 text-gray-500">
                <Icon className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Revenue + Order Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 ap-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-900">Revenue Over Time</h2>
          </div>
          {monthlyRevenueData.length === 0 ? (
            <EmptyState title="No revenue data" subtitle="Active orders will appear here." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenueData}>
                  <defs>
                    <linearGradient id="apRevFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0F3D5E" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="#0F3D5E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '12px',
                    }}
                    formatter={val => formatCurrency(val)}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#0F3D5E"
                    strokeWidth={2}
                    fill="url(#apRevFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="ap-card p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Orders by Status</h2>
          {ordersByStatusData.length === 0 ? (
            <EmptyState title="No orders" subtitle="Order status breakdown will appear here." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ordersByStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={2}
                  >
                    {ordersByStatusData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Retail vs Wholesale + Pending Dealers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 ap-card p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">
            Retail vs Wholesale Orders
          </h2>
          {orders.length === 0 ? (
            <EmptyState title="No order data" subtitle="Channel breakdown will appear here." />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={customerVsDealerData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="segment" tick={{ fontSize: 12, fill: '#4B5563' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '12px',
                    }}
                    formatter={(val, name) => (name === 'Revenue' ? formatCurrency(val) : val)}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#0F3D5E" radius={[4, 4, 0, 0]} barSize={40} />
                  <Bar yAxisId="right" dataKey="orders" name="Orders" fill="#0D9488" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="ap-card overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Pending Dealer Applications</h2>
            <Link
              to="/dealers"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D6FA5] hover:text-[#0F3D5E]"
            >
              Review <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {pendingDealerList.length === 0 ? (
            <EmptyState title="No pending applications" subtitle="All dealer applications are reviewed." />
          ) : (
            <div className="divide-y divide-gray-100">
              {pendingDealerList.map(dealer => (
                <div key={dealer.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">
                      {dealer.businessName || dealer.name}
                    </div>
                    <div className="text-xs text-gray-500 truncate">
                      {dealer.contactPerson || dealer.email}
                    </div>
                  </div>
                  <StatusBadge status="pending" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders & Recent Service Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="ap-card overflow-hidden">
          <div className="px-4 py-3.5 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Recent Orders</h2>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D6FA5] hover:text-[#0F3D5E]"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState title="No orders" subtitle="Orders placed from the mobile app appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-medium text-gray-500">
                    <th className="py-2.5 px-4">Order</th>
                    <th className="py-2.5 px-4">Customer</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recentOrders.map(order => (
                    <tr key={order.id} className="hover:bg-gray-50/60">
                      <td className="py-2.5 px-4 font-medium text-gray-900 whitespace-nowrap">
                        #{order.orderNumber || order.id.slice(0, 8)}
                      </td>
                      <td className="py-2.5 px-4 text-gray-600 truncate max-w-[160px]">
                        {order.customerName}
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-gray-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(order.totalAmount)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <StatusBadge status={order.orderStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="ap-card overflow-hidden">
          <div className="px-4 py-3.5 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Recent Service Requests</h2>
            <Link
              to="/services"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D6FA5] hover:text-[#0F3D5E]"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentServices.length === 0 ? (
            <EmptyState title="No service requests" subtitle="Service bookings appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-medium text-gray-500">
                    <th className="py-2.5 px-4">Request</th>
                    <th className="py-2.5 px-4">Service Type</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recentServices.map(sr => (
                    <tr key={sr.id} className="hover:bg-gray-50/60">
                      <td className="py-2.5 px-4 font-medium text-gray-900 whitespace-nowrap">
                        #{sr.serviceRequestNumber || sr.id.slice(0, 8)}
                      </td>
                      <td className="py-2.5 px-4 text-gray-600 truncate max-w-[170px]">
                        {SERVICE_TYPE_LABELS[sr.serviceType] || sr.serviceType}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-gray-500 whitespace-nowrap">
                        {sr.preferredDate || formatDate(sr.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <StatusBadge status={sr.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
