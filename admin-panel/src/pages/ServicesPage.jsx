import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  updateDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { Search, Wrench, Phone, MapPin, Calendar, X } from 'lucide-react';
import { db } from '../config/firebase';
import { SERVICE_STATUSES, SERVICE_TYPE_LABELS } from '../constants/categories';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import { dispatchAdminNotification } from '../services/notificationApi';
import { formatDate, getTimestampMillis } from '../utils/formatters';

const PAGE_SIZE = 10;

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [selectedService, setSelectedService] = useState(null);
  const [nextStatus, setNextStatus] = useState('pending');
  const [technician, setTechnician] = useState('');
  const [saving, setSaving] = useState(false);

  const { showToast } = useToast();

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'services'),
      snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setServices(list);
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
    return services.filter(sr => {
      if (statusFilter !== 'all' && sr.status !== statusFilter) return false;
      if (q) {
        const match =
          (sr.serviceRequestNumber || '').toLowerCase().includes(q) ||
          (sr.id || '').toLowerCase().includes(q) ||
          (sr.customerName || '').toLowerCase().includes(q) ||
          (sr.phone || '').toLowerCase().includes(q) ||
          (sr.address || '').toLowerCase().includes(q) ||
          (sr.problemDescription || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [services, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openManageModal = sr => {
    setSelectedService(sr);
    setNextStatus(sr.status || 'pending');
    setTechnician(typeof sr.technician === 'string' ? sr.technician : sr.technician?.name || '');
  };

  const handleUpdateService = async e => {
    e.preventDefault();
    if (!selectedService) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'services', selectedService.id), {
        status: nextStatus,
        technician: technician.trim() || null,
        updatedAt: serverTimestamp(),
      });

      if (selectedService.userId) {
        try {
          await addDoc(collection(db, 'notifications'), {
            userId: selectedService.userId,
            title: `Service #${selectedService.serviceRequestNumber || selectedService.id.slice(0, 8)} Updated`,
            message: `Your service request status is now ${nextStatus.replace(/_/g, ' ').toUpperCase()}${
              technician.trim() ? ` (Technician: ${technician.trim()})` : ''
            }.`,
            type: 'service',
            serviceId: selectedService.id,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        } catch (notifErr) {
          console.warn('Service notification skipped:', notifErr.message);
        }

        const srNo = selectedService.serviceRequestNumber || selectedService.id.slice(0, 8);
        const readableStatus = nextStatus.replace(/_/g, ' ').toUpperCase();
        const techNote = technician.trim() ? ` (Technician: ${technician.trim()})` : '';
        dispatchAdminNotification({
          eventType: 'service_booking',
          eventKey: `service_status_${selectedService.id}_${nextStatus}`,
          targetUserId: selectedService.userId,
          title: `Service #${srNo} Updated`,
          body: `Your service request status is now ${readableStatus}${techNote}.`,
          smsMessage: `AquaPure Service #${srNo}: Status is now ${readableStatus}${techNote}.`,
          data: { type: 'service', serviceId: selectedService.id },
          templateParams: { service_number: srNo, service_status: readableStatus },
          channels: ['push', 'email', 'sms'],
        });
      }

      showToast(`Service #${selectedService.serviceRequestNumber || selectedService.id.slice(0, 8)} updated`);
      setSelectedService(null);
    } catch (err) {
      showToast(err.message || 'Failed to update service request', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading service desk requests..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search service ID, customer, phone, address..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          <option value="all">All Statuses</option>
          {SERVICE_STATUSES.map(st => (
            <option key={st.value} value={st.value}>
              {st.label}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No service requests found"
            subtitle="Customer RO installation and maintenance bookings will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Service ID & Type</th>
                  <th className="py-3 px-4">Customer & Contact</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Technician</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginated.map(sr => (
                  <tr key={sr.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        #{sr.serviceRequestNumber || sr.id.slice(0, 8)}
                      </div>
                      <div className="text-xs font-medium text-sky-700 mt-0.5">
                        {SERVICE_TYPE_LABELS[sr.serviceType] || sr.serviceType}
                      </div>
                      {sr.problemDescription && (
                        <div className="text-xs text-slate-500 truncate max-w-xs mt-0.5">
                          {sr.problemDescription}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{sr.customerName}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone className="w-3 h-3" />
                        <span>{sr.phone}</span>
                      </div>
                      <div className="flex items-start gap-1 text-xs text-slate-500 max-w-xs mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{sr.address}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600">
                      <div className="flex items-center gap-1.5 font-medium text-slate-800">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{sr.preferredDate || formatDate(sr.createdAt)}</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">{sr.preferredTime || '—'}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {typeof sr.technician === 'string'
                        ? sr.technician
                        : sr.technician?.name || <span className="text-slate-400">Unassigned</span>}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={sr.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openManageModal(sr)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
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

      {/* Service Detail & Update Modal */}
      {selectedService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Service #{selectedService.serviceRequestNumber || selectedService.id.slice(0, 8)}
                </h3>
                <p className="text-xs text-slate-500">
                  Booked {formatDate(selectedService.createdAt, true)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateService} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div>
                  <span className="font-semibold text-slate-700">Customer:</span>{' '}
                  {selectedService.customerName} ({selectedService.phone})
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Service Type:</span>{' '}
                  {SERVICE_TYPE_LABELS[selectedService.serviceType] || selectedService.serviceType}
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Brand:</span>{' '}
                  {selectedService.waterPurifierBrand || 'AquaPure'}
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Address:</span>{' '}
                  {selectedService.address}
                </div>
                {selectedService.problemDescription && (
                  <div>
                    <span className="font-semibold text-slate-700">Notes:</span>{' '}
                    {selectedService.problemDescription}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Service Status
                </label>
                <select
                  value={nextStatus}
                  onChange={e => setNextStatus(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {SERVICE_STATUSES.map(st => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Technician (Optional)
                </label>
                <input
                  type="text"
                  value={technician}
                  onChange={e => setTechnician(e.target.value)}
                  placeholder="e.g. Rajesh Kumar (+91 98XXXXXXXX)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedService(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
