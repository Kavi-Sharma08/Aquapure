// Matches mobile-app/src/constants/categories.js
export const PRODUCT_CATEGORIES = [
  { id: 'purifiers', name: 'Water Purifiers' },
  { id: 'dispensers', name: 'Water Dispensers' },
  { id: 'pumps', name: 'Water Pumps' },
  { id: 'filters', name: 'Filters and Membranes' },
  { id: 'spares', name: 'Spare Parts and Accessories' },
];

export const CATEGORY_LABELS = Object.fromEntries(
  PRODUCT_CATEGORIES.map(c => [c.id, c.name])
);

export const ORDER_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const SERVICE_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'technician_assigned', label: 'Technician Assigned' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const SERVICE_TYPE_LABELS = {
  installation: 'New Purifier Installation',
  filter_replacement: 'Filter / Membrane Replacement',
  regular_maintenance: 'Periodic Maintenance & Sanitization',
  repair: 'Leakage & Motor Repair',
  water_testing: 'Water Quality & TDS Testing',
  uninstallation: 'Uninstallation / Relocation',
};
