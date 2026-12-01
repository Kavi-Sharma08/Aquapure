import { Loader2, AlertCircle, Inbox } from 'lucide-react';

export function LoadingState({ label = 'Loading data from Firestore...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
      <Loader2 className="w-8 h-8 animate-spin text-sky-600 mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-4 text-center bg-rose-50/60 border border-rose-200 rounded-2xl">
      <AlertCircle className="w-8 h-8 text-rose-600 mb-2" />
      <p className="text-sm font-semibold text-rose-900">Unable to load data</p>
      <p className="text-xs text-rose-700 mt-1 max-w-md">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'No records found', subtitle = 'Try adjusting your search or filter criteria.' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
      <div className="p-3 rounded-2xl bg-slate-100 text-slate-400 mb-3">
        <Inbox className="w-6 h-6" />
      </div>
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      <p className="text-xs text-slate-500 mt-1 max-w-sm">{subtitle}</p>
    </div>
  );
}
