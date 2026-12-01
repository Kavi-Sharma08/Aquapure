import { useState } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ShieldCheck, Database, UserCog } from 'lucide-react';
import { db } from '../config/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async e => {
    e.preventDefault();
    if (!user?.uid || !name.trim()) {
      showToast('Display name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: name.trim(),
        phone: phone.trim(),
        updatedAt: serverTimestamp(),
      });
      showToast('Admin profile updated');
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-4">
          <UserCog className="w-5 h-5 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">Administrator Profile</h2>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="text"
                value={profile?.email || user?.email || ''}
                disabled
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
              <input
                type="text"
                value={profile?.role || 'admin'}
                disabled
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500 uppercase"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">Connected Firebase Project</h2>
        </div>
        <div className="text-sm text-slate-600 space-y-1">
          <p>
            <span className="font-semibold text-slate-800">Project ID:</span>{' '}
            <code className="px-2 py-0.5 rounded bg-slate-100 text-xs">
              {import.meta.env.VITE_FIREBASE_PROJECT_ID || 'Not configured'}
            </code>
          </p>
          <p>
            <span className="font-semibold text-slate-800">Auth Domain:</span>{' '}
            <code className="px-2 py-0.5 rounded bg-slate-100 text-xs">
              {import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'Not configured'}
            </code>
          </p>
        </div>
        <div className="pt-2 flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <span>
            Role-based access control is enforced both in the Admin Panel and in Cloud Firestore Security Rules. Payment verification remains exclusively on the payment backend.
          </span>
        </div>
      </div>
    </div>
  );
}
