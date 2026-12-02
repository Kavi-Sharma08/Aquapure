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
import { Search, Check, X as XIcon } from 'lucide-react';
import { db } from '../config/firebase';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import Button from '../components/ui/Button';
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

  const [confirmAction, setConfirmAction] = useState(null);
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
              ? 'Dealer Application Approved'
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
        nextStatus === 'approved' ? 'Dealer Application Approved' : 'Dealer Application Update';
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

  if (loading) return <LoadingState label="Loading dealers..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      <div className="ap-card p-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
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
              className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors ${
                statusFilter === tab.key
                  ? 'bg-[#0F3D5E] text-white border-[#0F3D5E]'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search business, contact, GSTIN..."
            className="ap-input pl-9"
          />
        </div>
      </div>

      <div className="ap-card overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No dealers found"
            subtitle="Registered wholesale dealers appear here for review."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-medium text-gray-500">
                  <th className="py-2.5 px-4">Business & GSTIN</th>
                  <th className="py-2.5 px-4">Contact</th>
                  <th className="py-2.5 px-4">Address</th>
                  <th className="py-2.5 px-4">Registered</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {paginated.map(dealer => {
                  const status = dealer.approvalStatus || 'pending';
                  const addr =
                    typeof dealer.businessAddress === 'string'
                      ? dealer.businessAddress
                      : dealer.businessAddress?.fullAddress || '—';
                  return (
                    <tr key={dealer.id} className="hover:bg-gray-50/60">
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-900">
                          {dealer.businessName || dealer.name || 'Unnamed Business'}
                        </div>
                        <div className="text-xs text-gray-500 font-mono">
                          {dealer.gstin || 'No GSTIN'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-gray-900">{dealer.contactPerson || dealer.name || '—'}</div>
                        <div className="text-xs text-gray-500">{dealer.email}</div>
                        {dealer.phone && (
                          <div className="text-xs text-gray-500 tabular-nums">{dealer.phone}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-xs text-xs text-gray-600">
                        <span className="line-clamp-2">{addr}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                        {formatDate(dealer.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {status !== 'approved' && (
                            <Button
                              size="sm"
                              onClick={() => setConfirmAction({ dealer, nextStatus: 'approved' })}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </Button>
                          )}
                          {status !== 'rejected' && (
                            <Button
                              variant="dangerOutline"
                              size="sm"
                              onClick={() => setConfirmAction({ dealer, nextStatus: 'rejected' })}
                            >
                              <XIcon className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </Button>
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
            ? 'Approve Dealer'
            : 'Reject Dealer'
        }
        message={
          confirmAction?.nextStatus === 'approved'
            ? `Approve "${confirmAction?.dealer?.businessName || confirmAction?.dealer?.name}" for wholesale ordering?`
            : `Reject "${confirmAction?.dealer?.businessName || confirmAction?.dealer?.name}"? Wholesale ordering will remain disabled.`
        }
        confirmLabel={confirmAction?.nextStatus === 'approved' ? 'Approve' : 'Reject'}
        variant={confirmAction?.nextStatus === 'approved' ? 'primary' : 'danger'}
        loading={processing}
        onConfirm={handleConfirmDecision}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
