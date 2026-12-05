import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ImageOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { AdminOverviewStrip } from '../components/AdminOverviewStrip';
import { GradeBadge } from '../components/GradeBadge';
import { Money } from '../components/Money';
import { CATEGORY_LABELS, resolveImageUrl } from '../format';
import type {
  AdminOverview,
  CategorySlug,
  GradeCode,
  Product,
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

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [availableImages, setAvailableImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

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
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!modalOpen && !deletingProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        setDeletingProduct(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, deletingProduct]);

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
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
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
    setFormError(null);

    const cleanName = form.name.trim();
    if (!cleanName) {
      setFormError('Vui lòng nhập tên sản phẩm.');
      return;
    }

    const parsedPrice = Number(form.price);
    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
      setFormError('Giá bán phải là số nguyên không âm tính bằng đồng.');
      return;
    }

    const parsedStock = Number(form.stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setFormError('Số lượng tồn kho phải là số nguyên không âm.');
      return;
    }

    let parsedBattery: number | null = null;
    if (form.category !== 'phu-kien') {
      if (form.battery.trim() === '') {
        setFormError('Cần nhập phần trăm pin (0 đến 100) cho danh mục thiết bị này.');
        return;
      }
      const b = Number(form.battery);
      if (!Number.isInteger(b) || b < 0 || b > 100) {
        setFormError('Phần trăm pin phải là số nguyên từ 0 đến 100.');
        return;
      }
      parsedBattery = b;
    }

    const payload: ProductInput = {
      name: cleanName,
      category: form.category,
      grade: form.grade,
      battery: parsedBattery,
      price: parsedPrice,
      stock: parsedStock,
      image: form.image ? form.image : null,
      description: form.description.trim(),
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
      setFormError(err instanceof Error ? err.message : 'Không thể lưu sản phẩm.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingProduct) return;
    try {
      await api.deleteProduct(deletingProduct.id);
      setDeletingProduct(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xoá sản phẩm.');
      setDeletingProduct(null);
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
        <h1 style={{ margin: 0, fontSize: '1.75rem' }}>Quản trị · Sản phẩm</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={openAddModal}
          data-testid="admin-add-product-button"
        >
          <Plus size={17} aria-hidden="true" /> Thêm sản phẩm
        </button>
      </div>

      <AdminOverviewStrip overview={overview} />

      {error && (
        <div className="alert-error" role="alert">
          {error}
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
            Hiển thị <span className="mono">{filteredProducts.length}</span> /{' '}
            <span className="mono">{products.length}</span> thiết bị
          </span>
          <input
            type="search"
            aria-label="Tìm sản phẩm trong bảng quản trị"
            className="input-control"
            style={{ maxWidth: 280 }}
            placeholder="Lọc nhanh theo tên hoặc mã…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="admin-product-search-input"
          />
        </div>

        {loading ? (
          <div>Đang tải danh sách sản phẩm…</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table" data-testid="admin-products-table">
              <thead>
                <tr>
                  <th>Ảnh</th>
                  <th>Sản phẩm</th>
                  <th>Danh mục</th>
                  <th>Phân loại</th>
                  <th>Pin</th>
                  <th>Giá bán</th>
                  <th>Tồn kho</th>
                  <th>Thao tác</th>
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
                      <td>{CATEGORY_LABELS[product.category] ?? product.category}</td>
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
                          <span style={{ color: 'var(--raspberry)', fontWeight: 700 }}>Hết hàng (0)</span>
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
                            <Pencil size={14} aria-hidden="true" /> Sửa
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setDeletingProduct(product)}
                            data-testid={`admin-delete-product-${product.id}`}
                          >
                            <Trash2 size={14} aria-hidden="true" /> Xoá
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
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form className="modal-panel" onSubmit={handleSave} noValidate data-testid="admin-product-form">
            <h2 style={{ margin: '0 0 18px', fontSize: '1.35rem' }}>
              {editingProduct ? `Chỉnh sửa ${editingProduct.name}` : 'Thêm sản phẩm mới'}
            </h2>

            {formError && (
              <div className="alert-error" role="alert" data-testid="admin-product-form-error">
                {formError}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label" htmlFor="prod-name">
                  Tên sản phẩm
                </label>
                <input
                  id="prod-name"
                  name="name"
                  type="text"
                  className="input-control"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  data-testid="admin-product-name-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-category">
                  Danh mục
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
                  <option value="dien-thoai">Điện thoại</option>
                  <option value="may-tinh-bang">Máy tính bảng</option>
                  <option value="phu-kien">Phụ kiện</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-grade">
                  Phân loại ngoại hình
                </label>
                <select
                  id="prod-grade"
                  name="grade"
                  className="select-control"
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value as GradeCode })}
                  data-testid="admin-product-grade-select"
                >
                  <option value="A">A (Như mới)</option>
                  <option value="B">B (Trầy nhẹ)</option>
                  <option value="C">C (Trầy rõ)</option>
                  <option value="Parts">Parts (Lấy linh kiện)</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-battery">
                  Phần trăm pin (0–100)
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
                  placeholder={form.category === 'phu-kien' ? 'Phụ kiện không có pin' : '0 đến 100'}
                  value={form.battery}
                  onChange={(e) => setForm({ ...form, battery: e.target.value })}
                  data-testid="admin-product-battery-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-price">
                  Giá bán (đồng)
                </label>
                <input
                  id="prod-price"
                  name="price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1000}
                  className="input-control mono"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  data-testid="admin-product-price-input"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="prod-stock">
                  Số lượng tồn kho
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
                  Ảnh từ seed/images
                </label>
                <select
                  id="prod-image"
                  name="image"
                  className="select-control"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  data-testid="admin-product-image-select"
                >
                  <option value="">Không có ảnh</option>
                  {availableImages.map((imgPath) => (
                    <option key={imgPath} value={imgPath}>
                      {imgPath.replace('images/', '')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                <label className="field-label" htmlFor="prod-description">
                  Mô tả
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
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
                data-testid="admin-product-cancel-button"
              >
                Huỷ
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
                data-testid="admin-product-save-button"
              >
                {saving ? 'Đang lưu…' : 'Lưu sản phẩm'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deletingProduct && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          data-testid="delete-confirm-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingProduct(null);
          }}
        >
          <div className="modal-panel" style={{ maxWidth: 440 }}>
            <h2 style={{ margin: '0 0 10px', fontSize: '1.25rem' }}>Xác nhận xoá sản phẩm</h2>
            <p style={{ margin: '0 0 20px', color: 'var(--ink-muted)' }}>
              Bạn có chắc muốn xoá <strong>{deletingProduct.name}</strong> khỏi danh mục cửa hàng?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingProduct(null)}
                data-testid="delete-cancel-button"
              >
                Huỷ
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmDelete}
                data-testid="delete-confirm-button"
              >
                Xoá sản phẩm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
