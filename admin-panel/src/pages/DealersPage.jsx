import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  addDoc,
  writeBatch,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { Search, CheckCircle2, XCircle, Building2, MapPin, Phone, Mail } from 'lucide-react';
import { db } from '../config/firebase';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import ConfirmModal from '../components/ui/ConfirmModal';
import Pagination from '../components/ui/Pagination';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import { dispatchAdminNotification } from '../services/notificationApi';
import { formatDate, getTimestampMillis } from '../utils/formatters';

const PAGE_SIZE = 10;

export default function DealersPage() {
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [confirmAction, setConfirmAction] = useState(null); // { dealer, nextStatus }
  const [processing, setProcessing] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const q = query(collection(db, 'users'), where('role', '==', 'dealer'));
    const unsub = onSnapshot(
      q,
      snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setDealers(list);
        setLoading(false);
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const counts = useMemo(() => {
    return {
      all: dealers.length,
      pending: dealers.filter(d => (d.approvalStatus || 'pending') === 'pending').length,
      approved: dealers.filter(d => d.approvalStatus === 'approved').length,
      rejected: dealers.filter(d => d.approvalStatus === 'rejected').length,
    };
  }, [dealers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dealers.filter(d => {
      const st = d.approvalStatus || 'pending';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q) {
        const match =
          (d.businessName || '').toLowerCase().includes(q) ||
          (d.contactPerson || d.name || '').toLowerCase().includes(q) ||
          (d.email || '').toLowerCase().includes(q) ||
          (d.phone || '').toLowerCase().includes(q) ||
          (d.gstin || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [dealers, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleConfirmDecision = async () => {
    if (!confirmAction) return;
    const { dealer, nextStatus } = confirmAction;
    setProcessing(true);
    try {
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', dealer.id);
      batch.update(userRef, {
        approvalStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });

      const appRef = doc(db, 'dealerApplications', dealer.id);
      const appSnap = await getDoc(appRef);
      if (appSnap.exists()) {
        batch.update(appRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      try {
        await addDoc(collection(db, 'notifications'), {
          userId: dealer.id,
          title:
            nextStatus === 'approved'
              ? 'Dealer Application Approved! 🎉'
              : 'Dealer Application Update',
          message:
            nextStatus === 'approved'
              ? `Congratulations ${dealer.businessName || ''}! Your wholesale dealer account is now approved.`
              : `Your wholesale dealer application for ${dealer.businessName || ''} was not approved at this time.`,
          type: 'dealer',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } catch (notifErr) {
        console.warn('Dealer notification skipped:', notifErr.message);
      }

      const dealerTitle =
        nextStatus === 'approved' ? 'Dealer Application Approved!' : 'Dealer Application Update';
      const dealerBody =
        nextStatus === 'approved'
          ? `Congratulations ${dealer.businessName || ''}! Your wholesale dealer account is now approved.`
          : `Your wholesale dealer application for ${dealer.businessName || ''} was not approved at this time.`;
      dispatchAdminNotification({
        eventType: 'dealer_status',
        eventKey: `dealer_status_${dealer.id}_${nextStatus}`,
        targetUserId: dealer.id,
        title: dealerTitle,
        body: dealerBody,
        smsMessage: `AquaPure Dealer: ${dealerBody}`,
        data: { type: 'dealer' },
        templateParams: { dealer_status: nextStatus.toUpperCase() },
        channels: ['push', 'email', 'sms'],
      });

      showToast(
        `${dealer.businessName || dealer.name} marked as ${nextStatus}`,
        nextStatus === 'approved' ? 'success' : 'info'
      );
      setConfirmAction(null);
    } catch (err) {
      showToast(err.message || 'Failed to update dealer status', 'error');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <LoadingState label="Loading dealer accounts & applications..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      {/* Status Tabs + Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: `All (${counts.all})` },
            { key: 'pending', label: `Pending (${counts.pending})` },
            { key: 'approved', label: `Approved (${counts.approved})` },
            { key: 'rejected', label: `Rejected (${counts.rejected})` },
          ].map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                statusFilter === tab.key
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search business, contact, GSTIN..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No dealers found"
            subtitle="Registered wholesale dealers will appear here for review."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Business & GSTIN</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Business Address</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-4">Approval</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginated.map(dealer => {
                  const status = dealer.approvalStatus || 'pending';
                  const addr =
                    typeof dealer.businessAddress === 'string'
                      ? dealer.businessAddress
                      : dealer.businessAddress?.fullAddress || '—';
                  return (
                    <tr key={dealer.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {dealer.businessName || dealer.name || 'Unnamed Business'}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              GSTIN: {dealer.gstin || 'Not provided'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">
                          {dealer.contactPerson || dealer.name || '—'}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                          <Mail className="w-3 h-3" />
                          <span>{dealer.email}</span>
                        </div>
                        {dealer.phone && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <Phone className="w-3 h-3" />
                            <span>{dealer.phone}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex items-start gap-1.5 text-xs text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{addr}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(dealer.createdAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({ dealer, nextStatus: 'approved' })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          {status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({ dealer, nextStatus: 'rejected' })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          )}
                        </div>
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

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.nextStatus === 'approved'
            ? 'Approve Dealer Application'
            : 'Reject Dealer Application'
        }
        message={
          confirmAction?.nextStatus === 'approved'
            ? `Approve "${confirmAction?.dealer?.businessName || confirmAction?.dealer?.name}"? They will immediately gain wholesale pricing & ordering access in the mobile app.`
            : `Reject "${confirmAction?.dealer?.businessName || confirmAction?.dealer?.name}"? Wholesale ordering will remain blocked for this account.`
        }
        confirmLabel={
          confirmAction?.nextStatus === 'approved' ? 'Approve Dealer' : 'Reject Dealer'
        }
        variant={confirmAction?.nextStatus === 'approved' ? 'primary' : 'danger'}
        loading={processing}
        onConfirm={handleConfirmDecision}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
