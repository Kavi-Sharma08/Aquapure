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
import { Send, CheckCheck } from 'lucide-react';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import Button from '../components/ui/Button';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import { formatDate, getTimestampMillis } from '../utils/formatters';

export default function NotificationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [targetType, setTargetType] = useState('single');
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
        showToast('Select a recipient user', 'error');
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
      showToast(`Notification sent to ${recipients.length} recipient(s)`);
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
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="ap-card p-5 h-fit">
        <h2 className="text-sm font-semibold text-gray-900 mb-4">Send In-App Notification</h2>

        <form onSubmit={handleSend} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Audience</label>
            <select
              value={targetType}
              onChange={e => setTargetType(e.target.value)}
              className="ap-input"
            >
              <option value="single">Specific User</option>
              <option value="customers">All Customers</option>
              <option value="dealers">All Approved Dealers</option>
            </select>
          </div>

          {targetType === 'single' && (
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Recipient</label>
              <select
                value={targetUserId}
                onChange={e => setTargetUserId(e.target.value)}
                className="ap-input"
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
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Notification title"
              className="ap-input"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Message shown in the mobile app"
              className="ap-textarea"
            />
          </div>

          <Button type="submit" disabled={sending} className="w-full">
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Sending...' : 'Send Notification'}</span>
          </Button>
        </form>
      </div>

      <div className="lg:col-span-2 ap-card overflow-hidden">
        <div className="px-4 py-3.5 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Admin Inbox</h2>
          <span className="text-xs text-gray-500 tabular-nums">{notifications.length} total</span>
        </div>

        {notifications.length === 0 ? (
          <EmptyState
            title="No notifications"
            subtitle="Notifications addressed to your admin account appear here."
          />
        ) : (
          <div className="divide-y divide-gray-100">
            {notifications.map(n => (
              <div
                key={n.id}
                className={`px-4 py-3.5 flex items-start justify-between gap-4 ${
                  n.isRead ? 'bg-white' : 'bg-slate-50/70'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{n.title}</span>
                    <StatusBadge status={n.type || 'general'} />
                  </div>
                  <p className="text-xs text-gray-600 mt-1">{n.message}</p>
                  <p className="text-[11px] text-gray-400 mt-1">{formatDate(n.createdAt, true)}</p>
                </div>
                {!n.isRead && (
                  <Button variant="secondary" size="sm" onClick={() => handleMarkRead(n.id)}>
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark read</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
