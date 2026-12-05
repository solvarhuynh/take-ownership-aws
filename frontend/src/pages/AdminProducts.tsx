import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ImageOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { AdminOverviewStrip } from '../components/AdminOverviewStrip';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { Modal } from '../components/Modal';
import { prepareProductDetails, ProductDetailsEditor } from '../components/ProductDetailsEditor';
import { useI18n } from '../context/LanguageContext';
import { getCategoryLabel, getGradeMeaning, localizeApiError, resolveImageUrl } from '../format';
import type {
  AdminOverview,
  CategorySlug,
  GradeCode,
  Product,
  ProductDetails,
  ProductInput,
} from '../types';

interface FormState {
  name: string;
  category: CategorySlug;
  grade: GradeCode;
  battery: string;
  price: string;
  stock: string;
  image: string;
  description: string;
}

const INITIAL_FORM: FormState = {
  name: '',
  category: 'laptop',
  grade: 'A',
  battery: '90',
  price: '5000000',
  stock: '1',
  image: '',
  description: '',
};

const FORM_ERRORS = {
  name: ['Vui lòng nhập tên sản phẩm.', 'Enter a product name.'],
  price: ['Giá bán phải là số nguyên không âm hợp lệ tính bằng đồng.', 'Enter a valid non-negative whole price in VND.'],
  stock: ['Tồn kho phải là số nguyên không âm hợp lệ.', 'Enter a valid non-negative whole stock quantity.'],
  battery: ['Phần trăm pin phải là số nguyên từ 0 đến 100.', 'Battery health must be a whole number from 0 to 100.'],
} as const;

const DETAILS_ERRORS = {
  specification: ['Mỗi thông số cần có tên và giá trị. Hãy điền đủ hoặc xóa dòng trống.', 'Each specification needs a label and value. Complete or remove empty rows.'],
  duplicate: ['Tên thông số bị trùng. Hãy dùng một dòng cho mỗi thông số.', 'Specification labels must be unique. Use one row per specification.'],
  source: ['Mỗi nguồn cần có tên và đường dẫn http:// hoặc https:// hợp lệ.', 'Each reference needs a name and a valid http:// or https:// URL.'],
} as const;

export function AdminProductsPage() {
  const { lang, tx } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [availableImages, setAvailableImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [details, setDetails] = useState<ProductDetails | null>(null);
  const [detailsError, setDetailsError] = useState<keyof typeof DETAILS_ERRORS | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<keyof typeof FORM_ERRORS | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const deleteCancelRef = useRef<HTMLButtonElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, ov, meta] = await Promise.all([
        api.listProducts(),
        api.getAdminOverview(),
        api.getMeta(),
      ]);
      setProducts(prods);
      setOverview(ov);
      setAvailableImages(meta.images);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(INITIAL_FORM);
    setDetails(null);
    setDetailsError(null);
    setFormError(null);
    setValidationError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setDetails(product.details ?? null);
    setDetailsError(null);
    setForm({
      name: product.name,
      category: product.category,
      grade: product.grade,
      battery: product.battery !== null ? String(product.battery) : '',
      price: String(product.price),
      stock: String(product.stock),
      image: product.image ?? '',
      description: product.description,
    });
    setFormError(null);
    setValidationError(null);
    setModalOpen(true);
  };

  const handleCategoryChange = (nextCat: CategorySlug) => {
    setForm((prev) => ({
      ...prev,
      category: nextCat,
      battery: nextCat === 'phu-kien' ? '' : prev.battery || '85',
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);
    setValidationError(null);

    const cleanName = form.name.trim();
    if (!cleanName) {
      setValidationError('name');
      return;
    }

    const parsedPrice = Number(form.price);
    if (!form.price.trim() || !Number.isSafeInteger(parsedPrice) || parsedPrice < 0) {
      setValidationError('price');
      return;
    }

    const parsedStock = Number(form.stock);
    if (!form.stock.trim() || !Number.isSafeInteger(parsedStock) || parsedStock < 0) {
      setValidationError('stock');
      return;
    }

    let parsedBattery: number | null = null;
    if (form.category !== 'phu-kien') {
      if (form.battery.trim() === '') {
        setValidationError('battery');
        return;
      }
      const b = Number(form.battery);
      if (!Number.isInteger(b) || b < 0 || b > 100) {
        setValidationError('battery');
        return;
      }
      parsedBattery = b;
    }

    const cleanDetails = prepareProductDetails(details);
    const specifications = cleanDetails?.specifications ?? [];
    const sources = cleanDetails?.sources ?? [];
    if (specifications.some((spec) => !spec.label || !spec.value)) {
      setDetailsError('specification');
      return;
    }
    const labels = specifications.map((spec) => spec.label.toLocaleLowerCase());
    if (new Set(labels).size !== labels.length) {
      setDetailsError('duplicate');
      return;
    }
    if (sources.some((source) => {
      try {
        const url = new URL(source.url);
        return !source.label || !['https:', 'http:'].includes(url.protocol);
      } catch {
        return true;
      }
    })) {
      setDetailsError('source');
      return;
    }
    setDetailsError(null);

    const payload: ProductInput = {
      name: cleanName,
      category: form.category,
      grade: form.grade,
      battery: parsedBattery,
      price: parsedPrice,
      stock: parsedStock,
      image: form.image ? form.image : null,
      description: form.description.trim(),
      details: cleanDetails,
    };

    setSaving(true);
    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
      } else {
        await api.createProduct(payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingProduct || deleting) return;
    setDeleting(true);
    try {
      await api.deleteProduct(deletingProduct.id);
      setDeletingProduct(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete product.');
      setDeletingProduct(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="container">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          marginBottom: 20,
          flexWrap: 'wrap',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '1.75rem' }}>
          {tx('Quản trị · Sản phẩm', 'Admin · Products')}
        </h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={openAddModal}
          data-testid="admin-add-product-button"
        >
          <Plus size={17} aria-hidden="true" /> {tx('Thêm sản phẩm', 'Add product')}
        </button>
      </div>

      <AdminOverviewStrip overview={overview} />

      {error && (
        <div className="alert-error" role="alert">
          {localizeApiError(error, lang)}
        </div>
      )}

      <div className="panel">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 14,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
            {tx('Hiển thị ', 'Showing ')}
            <span className="mono">{filteredProducts.length}</span> /{' '}
            <span className="mono">{products.length}</span>
            {tx(' thiết bị', ' devices')}
          </span>
          <input
            type="search"
            aria-label={tx('Tìm sản phẩm trong bảng quản trị', 'Filter products in table')}
            className="input-control"
            style={{ maxWidth: 280 }}
            placeholder={tx('Lọc nhanh theo tên hoặc mã…', 'Filter by name or ID…')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="admin-product-search-input"
          />
        </div>

        {loading ? (
          <div>{tx('Đang tải danh sách sản phẩm…', 'Loading products…')}</div>
        ) : filteredProducts.length === 0 ? (
          <p className="empty-table-message">
            {tx('Không tìm thấy sản phẩm phù hợp.', 'No products match your search.')}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table" data-testid="admin-products-table">
              <thead>
                <tr>
                  <th>{tx('Ảnh', 'Photo')}</th>
                  <th>{tx('Sản phẩm', 'Product')}</th>
                  <th>{tx('Danh mục', 'Category')}</th>
                  <th>{tx('Phân loại', 'Grade')}</th>
                  <th>{tx('Pin', 'Battery')}</th>
                  <th>{tx('Giá bán', 'Price')}</th>
                  <th>{tx('Tồn kho', 'Stock')}</th>
                  <th>{tx('Thao tác', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => {
                  const imgUrl = resolveImageUrl(product.image);
                  return (
                    <tr key={product.id} data-testid={`admin-product-row-${product.id}`}>
                      <td>
                        <div
                          style={{
                            width: 48,
                            height: 38,
                            background: '#FFFFFF',
                            borderRadius: 6,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: 4,
                          }}
                        >
                          {imgUrl ? (
                            <img
                              src={imgUrl}
                              alt={product.name}
                              width={40}
                              height={30}
                              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                            />
                          ) : (
                            <ImageOff size={16} color="var(--ink-muted)" aria-hidden="true" />
                          )}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{product.name}</div>
                        <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          {product.id}
                        </div>
                      </td>
                      <td>{getCategoryLabel(product.category, lang)}</td>
                      <td>
                        <GradeBadge grade={product.grade} />
                      </td>
                      <td className="mono">
                        {product.battery !== null ? `${product.battery}%` : '—'}
                      </td>
                      <td>
                        <Money amount={product.price} />
                      </td>
                      <td className="mono">
                        {product.stock === 0 ? (
                          <span style={{ color: 'var(--raspberry)', fontWeight: 700 }}>
                            {tx('Hết hàng (0)', 'Sold out (0)')}
                          </span>
                        ) : (
                          product.stock
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditModal(product)}
                            data-testid={`admin-edit-product-${product.id}`}
                          >
                            <Pencil size={14} aria-hidden="true" /> {tx('Sửa', 'Edit')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setDeletingProduct(product)}
                            data-testid={`admin-delete-product-${product.id}`}
                          >
                            <Trash2 size={14} aria-hidden="true" /> {tx('Xoá', 'Delete')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <Modal
          labelledBy="product-form-title"
          busy={saving}
          initialFocusRef={nameInputRef}
          onClose={() => setModalOpen(false)}
        >
          <form className="modal-panel" onSubmit={handleSave} noValidate data-testid="admin-product-form">
            <h2 id="product-form-title" style={{ margin: '0 0 18px', fontSize: '1.35rem' }}>
              {editingProduct
                ? tx(`Chỉnh sửa ${editingProduct.name}`, `Edit ${editingProduct.name}`)
                : tx('Thêm sản phẩm mới', 'Add a new product')}
            </h2>

            {(formError || validationError) && (
              <div className="alert-error" role="alert" data-testid="admin-product-form-error">
                {validationError
                  ? tx(FORM_ERRORS[validationError][0], FORM_ERRORS[validationError][1])
                  : localizeApiError(formError!, lang)}
              </div>
            )}

            <fieldset className="product-form-fields" disabled={saving}>
              <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label" htmlFor="prod-name">
                  {tx('Tên sản phẩm', 'Product name')}
                </label>
                <input
                  id="prod-name"
                  name="name"
                  type="text"
                  ref={nameInputRef}
                  className="input-control"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  data-testid="admin-product-name-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-category">
                  {tx('Danh mục', 'Category')}
                </label>
                <select
                  id="prod-category"
                  name="category"
                  className="select-control"
                  value={form.category}
                  onChange={(e) => handleCategoryChange(e.target.value as CategorySlug)}
                  data-testid="admin-product-category-select"
                >
                  <option value="laptop">Laptop</option>
                  <option value="dien-thoai">{getCategoryLabel('dien-thoai', lang)}</option>
                  <option value="may-tinh-bang">{getCategoryLabel('may-tinh-bang', lang)}</option>
                  <option value="phu-kien">{getCategoryLabel('phu-kien', lang)}</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-grade">
                  {tx('Phân loại ngoại hình', 'Condition grade')}
                </label>
                <select
                  id="prod-grade"
                  name="grade"
                  className="select-control"
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value as GradeCode })}
                  data-testid="admin-product-grade-select"
                >
                  {(['A', 'B', 'C', 'Parts'] as const).map((grade) => (
                    <option key={grade} value={grade}>{grade} ({getGradeMeaning(grade, lang)})</option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-battery">
                  {tx('Phần trăm pin (0–100)', 'Battery health (0–100%)')}
                </label>
                <input
                  id="prod-battery"
                  name="battery"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  className="input-control mono"
                  disabled={form.category === 'phu-kien'}
                  placeholder={form.category === 'phu-kien'
                    ? tx('Phụ kiện không có pin', 'Not applicable')
                    : tx('0 đến 100', '0 to 100')}
                  value={form.battery}
                  onChange={(e) => setForm({ ...form, battery: e.target.value })}
                  data-testid="admin-product-battery-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-price">
                  {tx('Giá bán (đồng)', 'Price (VND)')}
                </label>
                <input
                  id="prod-price"
                  name="price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  className="input-control mono"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  data-testid="admin-product-price-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-stock">
                  {tx('Số lượng tồn kho', 'Stock quantity')}
                </label>
                <input
                  id="prod-stock"
                  name="stock"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="input-control mono"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  data-testid="admin-product-stock-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-image">
                  {tx('Ảnh sản phẩm', 'Product photo')}
                </label>
                <select
                  id="prod-image"
                  name="image"
                  className="select-control"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  data-testid="admin-product-image-select"
                >
                  <option value="">{tx('Không có ảnh', 'No photo')}</option>
                  {availableImages.map((imgPath) => (
                    <option key={imgPath} value={imgPath}>
                      {imgPath.replace('images/', '')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label" htmlFor="prod-description">
                  {tx('Mô tả', 'Description')}
                </label>
                <textarea
                  id="prod-description"
                  name="description"
                  rows={3}
                  className="textarea-control"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  data-testid="admin-product-description-input"
                />
              </div>
            </fieldset>

            <ProductDetailsEditor
              value={details}
              onChange={setDetails}
              disabled={saving}
              error={detailsError ? tx(DETAILS_ERRORS[detailsError][0], DETAILS_ERRORS[detailsError][1]) : null}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                data-testid="admin-product-cancel-button"
              >
                {tx('Huỷ', 'Cancel')}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
                data-testid="admin-product-save-button"
              >
                {saving ? tx('Đang lưu…', 'Saving…') : tx('Lưu sản phẩm', 'Save product')}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deletingProduct && (
        <Modal
          compact
          labelledBy="delete-product-title"
          busy={deleting}
          initialFocusRef={deleteCancelRef}
          testId="delete-confirm-modal"
          onClose={() => setDeletingProduct(null)}
        >
          <div className="modal-panel" style={{ maxWidth: 440 }}>
            <h2 id="delete-product-title" style={{ margin: '0 0 10px', fontSize: '1.25rem' }}>
              {tx('Xác nhận xoá sản phẩm', 'Delete this product?')}
            </h2>
            <p style={{ margin: '0 0 20px', color: 'var(--ink-muted)' }}>
              {tx('Xoá ', 'Remove ')}<strong>{deletingProduct.name}</strong>
              {tx(' khỏi danh mục cửa hàng?', ' from the store catalog?')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingProduct(null)}
                disabled={deleting}
                ref={deleteCancelRef}
                data-testid="delete-cancel-button"
              >
                {tx('Huỷ', 'Cancel')}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmDelete}
                disabled={deleting}
                data-testid="delete-confirm-button"
              >
                {deleting ? tx('Đang xoá…', 'Deleting…') : tx('Xoá sản phẩm', 'Delete product')}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
