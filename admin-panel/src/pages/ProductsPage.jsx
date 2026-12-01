import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { Plus, Search, Pencil, Trash2, Power } from 'lucide-react';
import { db } from '../config/firebase';
import { PRODUCT_CATEGORIES, CATEGORY_LABELS } from '../constants/categories';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/ui/StatusBadge';
import ConfirmModal from '../components/ui/ConfirmModal';
import Pagination from '../components/ui/Pagination';
import { LoadingState, ErrorState, EmptyState } from '../components/ui/DataState';
import ProductFormModal from '../components/products/ProductFormModal';
import { formatCurrency } from '../utils/formatters';

const PAGE_SIZE = 10;

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'products'),
      snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setProducts(list);
        setLoading(false);
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(p => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter === 'active' && p.isActive === false) return false;
      if (statusFilter === 'inactive' && p.isActive !== false) return false;
      if (q) {
        const match =
          (p.name || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSaveProduct = async payload => {
    if (editingProduct) {
      await updateDoc(doc(db, 'products', editingProduct.id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      showToast(`Updated "${payload.name}"`);
    } else {
      await addDoc(collection(db, 'products'), {
        ...payload,
        rating: 4.5,
        specifications: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Created "${payload.name}"`);
    }
  };

  const handleToggleActive = async product => {
    const nextState = product.isActive === false;
    try {
      await updateDoc(doc(db, 'products', product.id), {
        isActive: nextState,
        updatedAt: serverTimestamp(),
      });
      showToast(`${product.name} ${nextState ? 'enabled' : 'disabled'}`);
    } catch (err) {
      showToast(err.message || 'Could not update availability', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'products', deleteTarget.id));
      showToast(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message || 'Failed to delete product', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState label="Loading product catalogue..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search products by name, brand..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">All Categories</option>
            {PRODUCT_CATEGORIES.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Disabled Only</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setFormModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="No products match your filters"
            subtitle="Add a new product or clear your search/category filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Retail / Offer</th>
                  <th className="py-3 px-4">Wholesale (MOQ)</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginated.map(product => (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <img
                          src={product.imageUrl || 'https://via.placeholder.com/48?text=AP'}
                          alt={product.name}
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate max-w-[260px]">
                            {product.name}
                          </div>
                          <div className="text-xs text-slate-500">{product.brand || 'AquaPure'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {CATEGORY_LABELS[product.category] || product.category}
                    </td>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {formatCurrency(product.discountPrice ?? product.retailPrice)}
                      </div>
                      {product.discountPrice && product.discountPrice < product.retailPrice && (
                        <div className="text-xs text-slate-400 line-through">
                          {formatCurrency(product.retailPrice)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-indigo-700">
                        {formatCurrency(product.wholesalePrice)}
                      </div>
                      <div className="text-xs text-slate-500">
                        MOQ: {product.minOrderQuantity || 1}
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <span
                        className={`font-semibold ${
                          Number(product.stock) <= 5 ? 'text-rose-600' : 'text-slate-800'
                        }`}
                      >
                        {product.stock ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        status={product.isActive !== false ? 'active' : 'inactive'}
                        label={product.isActive !== false ? 'Active' : 'Disabled'}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(product)}
                          title={product.isActive !== false ? 'Disable product' : 'Enable product'}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(product);
                            setFormModalOpen(true);
                          }}
                          title="Edit product"
                          className="p-2 rounded-lg border border-slate-200 text-sky-600 hover:bg-sky-50"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(product)}
                          title="Delete product"
                          className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      <ProductFormModal
        key={`${formModalOpen ? 'open' : 'closed'}_${editingProduct?.id || 'new'}`}
        open={formModalOpen}
        product={editingProduct}
        onClose={() => setFormModalOpen(false)}
        onSave={handleSaveProduct}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This will remove it from the Firestore catalogue.`}
        confirmLabel="Delete Product"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
