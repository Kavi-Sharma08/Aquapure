import { useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { X, Upload, Loader2 } from 'lucide-react';
import { storage } from '../../config/firebase';
import { PRODUCT_CATEGORIES } from '../../constants/categories';
import { useToast } from '../../context/ToastContext';
import Button from '../ui/Button';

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
      showToast('Select a valid image file', 'error');
      return;
    }

    setUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageRef = ref(storage, `products/${Date.now()}_${safeName}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setForm(prev => ({ ...prev, imageUrl: url }));
      showToast('Image uploaded');
    } catch (err) {
      showToast(err.message || 'Image upload failed', 'error');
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
      setError('Retail price must be greater than zero.');
      return;
    }
    if (!Number.isFinite(wholesale) || wholesale <= 0) {
      setError('Wholesale price must be greater than zero.');
      return;
    }
    if (!Number.isFinite(discount) || discount <= 0 || discount > retail) {
      setError('Offer price must be greater than 0 and not exceed retail MRP.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock must be a non-negative integer.');
      return;
    }
    if (!Number.isInteger(moq) || moq < 1) {
      setError('Minimum wholesale quantity must be at least 1.');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-xl w-full my-8 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            {product ? 'Edit Product' : 'Add Product'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Product Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="AquaPure Copper Alkaline RO+UV+UF Purifier"
                className="ap-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Brand <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.brand}
                onChange={e => setForm(f => ({ ...f, brand: e.target.value }))}
                className="ap-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="ap-input"
              >
                {PRODUCT_CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Retail MRP (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                value={form.retailPrice}
                onChange={e => setForm(f => ({ ...f, retailPrice: e.target.value }))}
                className="ap-input tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Customer Offer Price (₹)
              </label>
              <input
                type="number"
                min="1"
                value={form.discountPrice}
                onChange={e => setForm(f => ({ ...f, discountPrice: e.target.value }))}
                placeholder="Defaults to Retail MRP"
                className="ap-input tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Wholesale Price (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                value={form.wholesalePrice}
                onChange={e => setForm(f => ({ ...f, wholesalePrice: e.target.value }))}
                className="ap-input tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Stock <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={e => setForm(f => ({ ...f, stock: e.target.value }))}
                  className="ap-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Dealer MOQ</label>
                <input
                  type="number"
                  min="1"
                  value={form.minOrderQuantity}
                  onChange={e => setForm(f => ({ ...f, minOrderQuantity: e.target.value }))}
                  className="ap-input tabular-nums"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Product Image</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))}
                  placeholder="https://..."
                  className="ap-input flex-1"
                />
                <label className="inline-flex items-center justify-center gap-1.5 h-[38px] px-3 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-medium text-gray-700 cursor-pointer shrink-0">
                  {uploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
              {form.imageUrl && (
                <div className="mt-2 flex items-center gap-2.5">
                  <img
                    src={form.imageUrl}
                    alt="Preview"
                    className="w-11 h-11 rounded-lg object-cover border border-gray-200"
                  />
                  <span className="text-xs text-gray-500 truncate">{form.imageUrl}</span>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                className="ap-textarea"
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-2 pt-1">
              <input
                id="isActiveToggle"
                type="checkbox"
                checked={form.isActive}
                onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                className="w-4 h-4 rounded border-gray-300 text-[#0F3D5E] focus:ring-[#1D6FA5]"
              />
              <label htmlFor="isActiveToggle" className="text-xs font-medium text-gray-700">
                Active in mobile catalogue
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200 flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving || uploading}>
              {saving ? 'Saving...' : product ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
