import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ShoppingCart,
  IndianRupee,
  Clock,
  CheckCircle2,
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

const PIE_COLORS = ['#0284c7', '#10b981', '#f59e0b', '#6366f1', '#8b5cf6', '#f43f5e'];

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
    const completedOrders = orders.filter(o => o.orderStatus === 'delivered').length;

    const customers = users.filter(u => u.role === 'customer');
    const dealers = users.filter(u => u.role === 'dealer');
    const pendingDealerUsers = dealers.filter(d => d.approvalStatus === 'pending').length;
    const pendingAppsCollection = dealerApps.filter(a => a.status === 'pending').length;
    const pendingDealers = Math.max(pendingDealerUsers, pendingAppsCollection);
    const pendingServices = services.filter(s => s.status === 'pending').length;

    return {
      totalOrders: orders.length,
      totalRevenue,
      pendingOrders,
      completedOrders,
      totalCustomers: customers.length,
      totalDealers: dealers.length,
      pendingDealers,
      pendingServices,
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
      { segment: 'Customer (Retail)', orders: customerOrders, revenue: customerRevenue },
      { segment: 'Dealer (Wholesale)', orders: dealerOrders, revenue: dealerRevenue },
    ];
  }, [orders]);

  const popularProductsData = useMemo(() => {
    const map = new Map();
    for (const o of orders) {
      if (o.orderStatus === 'cancelled') continue;
      for (const item of o.items || []) {
        const key = item.productId || item.name || item.productName;
        if (!key) continue;
        const name = item.name || item.productName || key;
        const prev = map.get(key) || {
          name: name.length > 22 ? `${name.slice(0, 22)}...` : name,
          units: 0,
        };
        prev.units += Number(item.quantity || 1);
        map.set(key, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.units - a.units)
      .slice(0, 5);
  }, [orders]);

  const recentOrders = useMemo(
    () => [...orders].sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)).slice(0, 5),
    [orders]
  );

  const recentServices = useMemo(
    () => [...services].sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt)).slice(0, 5),
    [services]
  );

  if (loading) return <LoadingState label="Loading live dashboard metrics..." />;
  if (error) return <ErrorState message={error} />;

  const kpiCards = [
    { label: 'Total Orders', value: stats.totalOrders, icon: ShoppingCart, color: 'text-sky-600 bg-sky-50' },
    { label: 'Total Revenue', value: formatCurrency(stats.totalRevenue), icon: IndianRupee, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Pending Orders', value: stats.pendingOrders, icon: Clock, color: 'text-amber-600 bg-amber-50' },
    { label: 'Completed Orders', value: stats.completedOrders, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Total Customers', value: stats.totalCustomers, icon: Users, color: 'text-sky-600 bg-sky-50' },
    { label: 'Total Dealers', value: stats.totalDealers, icon: Building2, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Pending Dealers', value: stats.pendingDealers, icon: FileClock, color: 'text-amber-600 bg-amber-50' },
    { label: 'Pending Services', value: stats.pendingServices, icon: Wrench, color: 'text-rose-600 bg-rose-50' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map(card => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between shadow-xs"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                  {card.value}
                </p>
              </div>
              <div className={`p-3 rounded-xl ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1: Monthly Revenue + Orders by Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Monthly Revenue Overview
          </h2>
          {monthlyRevenueData.length === 0 ? (
            <EmptyState title="No revenue data yet" subtitle="Completed and active orders will appear here." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenueData}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip formatter={val => formatCurrency(val)} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#0284c7"
                    strokeWidth={2}
                    fill="url(#revGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Orders by Status</h2>
          {ordersByStatusData.length === 0 ? (
            <EmptyState title="No orders yet" subtitle="Order status breakdown will appear here." />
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
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {ordersByStatusData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2: Sales Comparison (Retail vs Wholesale) + Popular Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Customer vs Dealer Sales Comparison
          </h2>
          {orders.length === 0 ? (
            <EmptyState title="No sales data yet" subtitle="Retail vs wholesale revenue comparison will appear here." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={customerVsDealerData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="segment" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val, name) => (name === 'Revenue' ? formatCurrency(val) : val)}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#0284c7" radius={[6, 6, 0, 0]} />
                  <Bar yAxisId="right" dataKey="orders" name="Orders" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Most Popular Products (Units Sold)
          </h2>
          {popularProductsData.length === 0 ? (
            <EmptyState title="No product sales yet" subtitle="Top selling products will appear once orders arrive." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={popularProductsData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip />
                  <Bar dataKey="units" name="Units" fill="#10b981" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders & Recent Service Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Orders */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Orders</h2>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState title="No orders yet" subtitle="Orders placed from the mobile app will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {recentOrders.map(order => (
                <div key={order.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        #{order.orderNumber || order.id.slice(0, 8)}
                      </span>
                      <StatusBadge status={order.userRole || 'customer'} />
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {order.customerName} • {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(order.totalAmount)}
                    </div>
                    <div className="mt-1">
                      <StatusBadge status={order.orderStatus} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Service Requests */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Service Requests</h2>
            <Link
              to="/services"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentServices.length === 0 ? (
            <EmptyState title="No service requests yet" subtitle="Customer service bookings will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {recentServices.map(sr => (
                <div key={sr.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      #{sr.serviceRequestNumber || sr.id.slice(0, 8)} •{' '}
                      {SERVICE_TYPE_LABELS[sr.serviceType] || sr.serviceType}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {sr.customerName} • {sr.preferredDate || formatDate(sr.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={sr.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
