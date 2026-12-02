import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, Droplets } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F8FA] text-gray-600">
        <div className="flex items-center gap-2 text-[#0F3D5E] font-semibold text-base mb-3">
          <Droplets className="w-5 h-5" />
          <span>AquaPure Operations</span>
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-[#0F3D5E]" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
