import { useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { X, Upload, Loader2, Image as ImageIcon } from 'lucide-react';
import { storage } from '../../config/firebase';
import { PRODUCT_CATEGORIES } from '../../constants/categories';
import { useToast } from '../../context/ToastContext';

function buildInitialForm(product) {
  if (!product) {
    return {
      name: '',
      brand: 'AquaPure',
      category: 'purifiers',
      description: '',
      retailPrice: '',
      discountPrice: '',
      wholesalePrice: '',
      stock: '50',
      minOrderQuantity: '1',
      imageUrl: '',
      isActive: true,
    };
  }
  return {
    name: product.name || '',
    brand: product.brand || 'AquaPure',
    category: product.category || 'purifiers',
    description: product.description || '',
    retailPrice: String(product.retailPrice ?? ''),
    discountPrice: String(product.discountPrice ?? ''),
    wholesalePrice: String(product.wholesalePrice ?? ''),
    stock: String(product.stock ?? 0),
    minOrderQuantity: String(product.minOrderQuantity ?? 1),
    imageUrl: product.imageUrl || '',
    isActive: product.isActive !== false,
  };
}

export default function ProductFormModal({ open, product, onClose, onSave }) {
  const [form, setForm] = useState(() => buildInitialForm(product));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useToast();

  if (!open) return null;

  const handleImageUpload = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'error');
      return;
    }

    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageRef = ref(storage, `products/${Date.now()}_${safeName}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setForm(prev => ({ ...prev, imageUrl: url }));
      showToast('Product image uploaded');
    } catch (err) {
      showToast(err.message || 'Image upload failed (you can still paste an image URL)', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');

    const retail = Number(form.retailPrice);
    const discount = form.discountPrice !== '' ? Number(form.discountPrice) : retail;
    const wholesale = Number(form.wholesalePrice);
    const stock = Number(form.stock);
    const moq = Number(form.minOrderQuantity || 1);

    if (!form.name.trim() || !form.brand.trim()) {
      setError('Product name and brand are required.');
      return;
    }
    if (!Number.isFinite(retail) || retail <= 0) {
      setError('Retail price must be a positive number.');
      return;
    }
    if (!Number.isFinite(wholesale) || wholesale <= 0) {
      setError('Wholesale price must be a positive number.');
      return;
    }
    if (!Number.isFinite(discount) || discount <= 0 || discount > retail) {
      setError('Discount price must be > 0 and <= retail price.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock must be a non-negative integer.');
      return;
    }
    if (!Number.isInteger(moq) || moq < 1) {
      setError('Minimum wholesale order quantity must be at least 1.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        brand: form.brand.trim(),
        category: form.category,
        description: form.description.trim(),
        retailPrice: retail,
        discountPrice: discount,
        wholesalePrice: wholesale,
        stock,
        minOrderQuantity: moq,
        imageUrl: form.imageUrl.trim(),
        isActive: Boolean(form.isActive),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full my-8 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">
            {product ? 'Edit Product' : 'Add New Product'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="AquaPure Copper Alkaline RO+UV+UF Purifier"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand *</label>
              <input
                type="text"
                value={form.brand}
                onChange={e => setForm(f => ({ ...f, brand: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {PRODUCT_CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Retail MRP (₹) *
              </label>
              <input
                type="number"
                min="1"
                value={form.retailPrice}
                onChange={e => setForm(f => ({ ...f, retailPrice: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer Offer / Discount Price (₹)
              </label>
              <input
                type="number"
                min="1"
                value={form.discountPrice}
                onChange={e => setForm(f => ({ ...f, discountPrice: e.target.value }))}
                placeholder="Defaults to Retail MRP"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dealer Wholesale Price (₹) *
              </label>
              <input
                type="number"
                min="1"
                value={form.wholesalePrice}
                onChange={e => setForm(f => ({ ...f, wholesalePrice: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Stock *</label>
                <input
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={e => setForm(f => ({ ...f, stock: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Dealer MOQ</label>
                <input
                  type="number"
                  min="1"
                  value={form.minOrderQuantity}
                  onChange={e => setForm(f => ({ ...f, minOrderQuantity: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Image URL or Upload
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))}
                  placeholder="https://..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
              {form.imageUrl ? (
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={form.imageUrl}
                    alt="Preview"
                    className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                  />
                  <span className="text-xs text-slate-500 truncate">{form.imageUrl}</span>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                  <ImageIcon className="w-4 h-4" />
                  <span>No image configured yet</span>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Purification stages, capacity, TDS range, warranty..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-2.5">
              <input
                id="isActiveToggle"
                type="checkbox"
                checked={form.isActive}
                onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <label htmlFor="isActiveToggle" className="text-sm font-medium text-slate-700">
                Product is active and visible in mobile app
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : product ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
