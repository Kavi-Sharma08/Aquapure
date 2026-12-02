import { useState } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';

export default function SettingsPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async e => {
    e.preventDefault();
    if (!user?.uid || !name.trim()) {
      showToast('Name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: name.trim(),
        phone: phone.trim(),
        updatedAt: serverTimestamp(),
      });
      showToast('Profile updated');
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="ap-card p-5">
        <h2 className="text-sm font-semibold text-gray-900 mb-4">Administrator Account</h2>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="ap-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="ap-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
              <input
                type="text"
                value={profile?.email || user?.email || ''}
                disabled
                className="ap-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Role</label>
              <input
                type="text"
                value={(profile?.role || 'admin').toUpperCase()}
                disabled
                className="ap-input"
              />
            </div>
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </form>
      </div>

      <div className="ap-card p-5 space-y-2.5">
        <h2 className="text-sm font-semibold text-gray-900">Environment</h2>
        <div className="text-xs text-gray-600 space-y-1.5">
          <div className="flex items-center justify-between py-1 border-b border-gray-100">
            <span>Firebase Project</span>
            <code className="font-mono text-gray-900">
              {import.meta.env.VITE_FIREBASE_PROJECT_ID || 'Not configured'}
            </code>
          </div>
          <div className="flex items-center justify-between py-1 border-b border-gray-100">
            <span>Auth Domain</span>
            <code className="font-mono text-gray-900">
              {import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'Not configured'}
            </code>
          </div>
          <div className="flex items-center justify-between py-1">
            <span>Payment / Notification Backend</span>
            <code className="font-mono text-gray-900">
              {import.meta.env.VITE_PAYMENT_API_URL || 'Not configured'}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
