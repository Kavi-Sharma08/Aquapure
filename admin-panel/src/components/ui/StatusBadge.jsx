const STATUS_STYLES = {
  // Orders & Services
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  accepted: 'bg-sky-50 text-sky-800 border-sky-200',
  scheduled: 'bg-sky-50 text-sky-800 border-sky-200',
  processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  in_progress: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  technician_assigned: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  shipped: 'bg-violet-50 text-violet-800 border-violet-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-800 border-rose-200',

  // Payment & Dealer Approval
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  failed: 'bg-rose-50 text-rose-800 border-rose-200',

  // Roles & Availability
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  customer: 'bg-sky-50 text-sky-800 border-sky-200',
  dealer: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  admin: 'bg-slate-900 text-white border-slate-900',
};

export default function StatusBadge({ status, label }) {
  const normalized = String(status || 'unknown').toLowerCase();
  const style = STATUS_STYLES[normalized] || 'bg-slate-100 text-slate-700 border-slate-200';
  const display =
    label ||
    normalized
      .replace(/_/g, ' ')
      .replace(/\b\w/g, ch => ch.toUpperCase());

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style}`}
    >
      {display}
    </span>
  );
}
