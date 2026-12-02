import { Loader2, AlertCircle, Inbox } from 'lucide-react';
import Button from './Button';

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-gray-500">
      <Loader2 className="w-6 h-6 animate-spin text-[#0F3D5E] mb-2.5" />
      <p className="text-xs font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center bg-rose-50/50 border border-rose-200 rounded-xl">
      <AlertCircle className="w-6 h-6 text-rose-600 mb-2" />
      <p className="text-sm font-semibold text-gray-900">Unable to load data</p>
      <p className="text-xs text-rose-700 mt-1 max-w-md">{message}</p>
      {onRetry && (
        <Button variant="danger" size="sm" onClick={onRetry} className="mt-4">
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'No records found', subtitle = 'Adjust your search or filter criteria.' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="p-2.5 rounded-lg bg-gray-100 text-gray-400 mb-2.5">
        <Inbox className="w-5 h-5" />
      </div>
      <p className="text-sm font-medium text-gray-800">{title}</p>
      <p className="text-xs text-gray-500 mt-0.5 max-w-sm">{subtitle}</p>
    </div>
  );
}
