import { useEffect, useState } from 'react';
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { Bell, Send, CheckCheck, ShieldAlert } from 'lucide-react';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import { formatDate, getTimestampMillis } from '../utils/formatters';

export default function NotificationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [targetType, setTargetType] = useState('single'); // 'single' | 'customers' | 'dealers'
  const [targetUserId, setTargetUserId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setNotifications(list);
        setLoading(false);
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );

    getDocs(collection(db, 'users'))
      .then(snap => {
        const list = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(u => u.role === 'customer' || u.role === 'dealer');
        setUsers(list);
        if (list.length > 0) setTargetUserId(list[0].id);
      })
      .catch(() => {});

    return () => unsub();
  }, [user?.uid]);

  const handleMarkRead = async id => {
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
    } catch (err) {
      showToast(err.message || 'Could not update notification', 'error');
    }
  };

  const handleSend = async e => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showToast('Title and message are required', 'error');
      return;
    }

    let recipients = [];
    if (targetType === 'single') {
      if (!targetUserId) {
        showToast('Please select a recipient user', 'error');
        return;
      }
      recipients = [targetUserId];
    } else if (targetType === 'customers') {
      recipients = users.filter(u => u.role === 'customer').map(u => u.id);
    } else if (targetType === 'dealers') {
      recipients = users
        .filter(u => u.role === 'dealer' && u.approvalStatus === 'approved')
        .map(u => u.id);
    }

    if (recipients.length === 0) {
      showToast('No matching recipients found', 'error');
      return;
    }

    setSending(true);
    try {
      await Promise.all(
        recipients.map(uid =>
          addDoc(collection(db, 'notifications'), {
            userId: uid,
            title: title.trim(),
            message: message.trim(),
            type: 'general',
            isRead: false,
            createdAt: serverTimestamp(),
          })
        )
      );
      showToast(`In-app notification sent to ${recipients.length} recipient(s)`);
      setTitle('');
      setMessage('');
    } catch (err) {
      showToast(err.message || 'Failed to send notification', 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingState label="Loading notifications..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Send In-App Notification */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs h-fit">
        <div className="flex items-center gap-2 mb-4">
          <Send className="w-4 h-4 text-sky-600" />
          <h2 className="text-sm font-bold text-slate-900">Send In-App Notification</h2>
        </div>

        <form onSubmit={handleSend} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Audience</label>
            <select
              value={targetType}
              onChange={e => setTargetType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="single">Specific Customer / Dealer</option>
              <option value="customers">All Customers</option>
              <option value="dealers">All Approved Dealers</option>
            </select>
          </div>

          {targetType === 'single' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Recipient</label>
              <select
                value={targetUserId}
                onChange={e => setTargetUserId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {users.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.businessName || u.name || u.email} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Festive RO Service Offer"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message *</label>
            <textarea
              rows={3}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Write the message shown in the mobile app..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {sending ? 'Sending...' : 'Send In-App Notification'}
          </button>
        </form>

        <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Creates Firestore in-app notifications visible in the mobile app. Push notifications (FCM) require a server-side backend with Admin SDK.
          </span>
        </div>
      </div>

      {/* Admin Notification Inbox */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-sky-600" />
            <h2 className="text-sm font-bold text-slate-900">Your Admin Notifications</h2>
          </div>
          <span className="text-xs text-slate-500">{notifications.length} total</span>
        </div>

        {notifications.length === 0 ? (
          <EmptyState
            title="No notifications for your admin account"
            subtitle="Per Firestore security rules, only notifications addressed to your UID are readable here."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map(n => (
              <div
                key={n.id}
                className={`px-5 py-4 flex items-start justify-between gap-4 ${
                  n.isRead ? 'bg-white' : 'bg-sky-50/40'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                    <StatusBadge status={n.type || 'general'} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{formatDate(n.createdAt, true)}</p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100 shrink-0"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
