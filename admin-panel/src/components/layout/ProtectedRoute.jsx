import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, Droplets } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600">
        <div className="flex items-center gap-2 text-sky-600 font-bold text-xl mb-3">
          <Droplets className="w-6 h-6" />
          <span>AquaPure Admin</span>
        </div>
        <Loader2 className="w-7 h-7 animate-spin text-sky-600 mb-2" />
        <p className="text-sm">Verifying administrator session...</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
