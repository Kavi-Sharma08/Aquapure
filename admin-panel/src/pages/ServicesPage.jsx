import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  updateDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { Search, Wrench, X } from 'lucide-react';
import { db } from '../config/firebase';
import { SERVICE_STATUSES, SERVICE_TYPE_LABELS } from '../constants/categories';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import Button from '../components/ui/Button';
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

  if (loading) return <LoadingState label="Loading service requests..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      <div className="ap-card p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search service ID, customer, phone, address..."
            className="ap-input pl-9"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="ap-input sm:w-52"
        >
          <option value="all">All Statuses</option>
          {SERVICE_STATUSES.map(st => (
            <option key={st.value} value={st.value}>
              {st.label}
            </option>
          ))}
        </select>
      </div>

      <div className="ap-card overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No service requests"
            subtitle="Customer installation and maintenance bookings appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-medium text-gray-500">
                  <th className="py-2.5 px-4">Request</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Schedule</th>
                  <th className="py-2.5 px-4">Technician</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {paginated.map(sr => (
                  <tr key={sr.id} className="hover:bg-gray-50/60">
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">
                        #{sr.serviceRequestNumber || sr.id.slice(0, 8)}
                      </div>
                      <div className="text-xs text-[#1D6FA5] mt-0.5">
                        {SERVICE_TYPE_LABELS[sr.serviceType] || sr.serviceType}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">{sr.customerName}</div>
                      <div className="text-xs text-gray-500 tabular-nums">{sr.phone}</div>
                      <div className="text-xs text-gray-500 line-clamp-1 max-w-xs">
                        {sr.address}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-gray-600">
                      <div className="font-medium text-gray-800">
                        {sr.preferredDate || formatDate(sr.createdAt)}
                      </div>
                      <div className="text-gray-500">{sr.preferredTime || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-700">
                      {typeof sr.technician === 'string'
                        ? sr.technician
                        : sr.technician?.name || <span className="text-gray-400">Unassigned</span>}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={sr.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button variant="secondary" size="sm" onClick={() => openManageModal(sr)}>
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Manage</span>
                      </Button>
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

      {selectedService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-lg w-full overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">
                  Service #{selectedService.serviceRequestNumber || selectedService.id.slice(0, 8)}
                </h3>
                <p className="text-xs text-gray-500">
                  {formatDate(selectedService.createdAt, true)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateService} className="p-5 space-y-4">
              <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200 text-xs space-y-1 text-gray-700">
                <div>
                  <span className="font-medium text-gray-900">Customer:</span>{' '}
                  {selectedService.customerName} ({selectedService.phone})
                </div>
                <div>
                  <span className="font-medium text-gray-900">Service:</span>{' '}
                  {SERVICE_TYPE_LABELS[selectedService.serviceType] || selectedService.serviceType}
                </div>
                <div>
                  <span className="font-medium text-gray-900">Brand:</span>{' '}
                  {selectedService.waterPurifierBrand || 'AquaPure'}
                </div>
                <div>
                  <span className="font-medium text-gray-900">Address:</span>{' '}
                  {selectedService.address}
                </div>
                {selectedService.problemDescription && (
                  <div>
                    <span className="font-medium text-gray-900">Notes:</span>{' '}
                    {selectedService.problemDescription}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={nextStatus}
                  onChange={e => setNextStatus(e.target.value)}
                  className="ap-input"
                >
                  {SERVICE_STATUSES.map(st => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Assigned Technician
                </label>
                <input
                  type="text"
                  value={technician}
                  onChange={e => setTechnician(e.target.value)}
                  placeholder="Name & phone (optional)"
                  className="ap-input"
                />
              </div>

              <div className="pt-3 border-t border-gray-200 flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSelectedService(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
