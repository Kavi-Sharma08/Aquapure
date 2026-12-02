const STATUS_STYLES = {
  pending: 'bg-amber-50/80 text-amber-800 border-amber-200/80',
  confirmed: 'bg-sky-50/80 text-sky-800 border-sky-200/80',
  accepted: 'bg-sky-50/80 text-sky-800 border-sky-200/80',
  scheduled: 'bg-sky-50/80 text-sky-800 border-sky-200/80',
  processing: 'bg-slate-100 text-slate-800 border-slate-200',
  in_progress: 'bg-slate-100 text-slate-800 border-slate-200',
  technician_assigned: 'bg-slate-100 text-slate-800 border-slate-200',
  shipped: 'bg-teal-50/80 text-teal-800 border-teal-200/80',
  delivered: 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80',
  completed: 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80',
  cancelled: 'bg-rose-50/80 text-rose-800 border-rose-200/80',

  paid: 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80',
  approved: 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80',
  rejected: 'bg-rose-50/80 text-rose-800 border-rose-200/80',
  failed: 'bg-rose-50/80 text-rose-800 border-rose-200/80',

  active: 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80',
  inactive: 'bg-gray-100 text-gray-600 border-gray-200',
  customer: 'bg-slate-100 text-slate-700 border-slate-200',
  dealer: 'bg-sky-50/80 text-[#0F3D5E] border-sky-200/80',
  admin: 'bg-[#0F3D5E] text-white border-[#0F3D5E]',
};

export default function StatusBadge({ status, label }) {
  const normalized = String(status || 'unknown').toLowerCase();
  const style = STATUS_STYLES[normalized] || 'bg-gray-100 text-gray-700 border-gray-200';
  const display =
    label ||
    normalized
      .replace(/_/g, ' ')
      .replace(/\b\w/g, ch => ch.toUpperCase());

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${style}`}
    >
      {display}
    </span>
  );
}
