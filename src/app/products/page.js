'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/utils/supabase';
import { 
  Package, 
  Search, 
  Plus, 
  Edit, 
  AlertTriangle, 
  Check, 
  X, 
  TrendingUp, 
  DollarSign 
} from 'lucide-react';

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All'); // All, Low Stock

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null); // null = adding new
  const [formData, setFormData] = useState({
    name: '',
    category: 'General',
    cost_price: '',
    selling_price: '',
    reorder_level: '5',
    is_active: true,
    initial_stock: '0',
  });
  
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, []);

  async function fetchProducts() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setProducts(data || []);
    } catch (err) {
      console.error('Error fetching products:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Handle open modal for new product
  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      category: 'General',
      cost_price: '',
      selling_price: '',
      reorder_level: '5',
      is_active: true,
      initial_stock: '0',
    });
    setIsModalOpen(true);
  };

  // Handle open modal for editing
  const handleOpenEditModal = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      category: product.category || 'General',
      cost_price: product.cost_price.toString(),
      selling_price: product.selling_price.toString(),
      reorder_level: product.reorder_level.toString(),
      is_active: product.is_active,
      initial_stock: '0', // Not used for edit
    });
    setIsModalOpen(true);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        category: formData.category.trim() || 'General',
        cost_price: parseFloat(formData.cost_price) || 0,
        selling_price: parseFloat(formData.selling_price) || 0,
        reorder_level: parseInt(formData.reorder_level) || 0,
        is_active: formData.is_active,
      };

      if (editingProduct) {
        // Update
        const { error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id);

        if (error) throw error;
      } else {
        // Insert product (stock_quantity will default to 0 in database)
        const { data, error } = await supabase
          .from('products')
          .insert([payload])
          .select();

        if (error) throw error;
        
        const createdProduct = data?.[0];
        const initialStockQty = parseInt(formData.initial_stock) || 0;

        // If user defined an initial stock, create a stock movement record
        if (createdProduct && initialStockQty > 0) {
          const { error: movementError } = await supabase
            .from('stock_movements')
            .insert([
              {
                product_id: createdProduct.id,
                type: 'adjustment',
                quantity: initialStockQty,
                notes: 'Initial Stock Adjustment',
              },
            ]);
          if (movementError) throw movementError;
        }
      }

      setIsModalOpen(false);
      fetchProducts();
    } catch (err) {
      alert('Error saving product: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter products based on search term and category filter
  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          p.category.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCategory = categoryFilter === 'All' || p.category === categoryFilter;
    
    const isLowStock = p.stock_quantity <= p.reorder_level;
    const matchesStock = stockFilter === 'All' || (stockFilter === 'Low' && isLowStock);

    return matchesSearch && matchesCategory && matchesStock;
  });

  // KPI Calculations
  const totalProducts = products.length;
  const activeProducts = products.filter(p => p.is_active).length;
  const lowStockProducts = products.filter(p => p.stock_quantity <= p.reorder_level).length;
  const totalValue = products.reduce((acc, p) => acc + (p.stock_quantity * p.cost_price), 0);

  // Get list of unique categories
  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category || 'General')))];

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Products & Inventory</h1>
          <p>Manage your catalog, selling prices, and track stock levels.</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="card kpi-card">
          <span className="card-title"><Package size={16} /> Total Products</span>
          <span className="kpi-value">{totalProducts}</span>
          <span className="kpi-trend" style={{ color: 'var(--color-text-muted)' }}>
            {activeProducts} Active catalog items
          </span>
        </div>

        <div className="card kpi-card">
          <span className="card-title" style={{ color: lowStockProducts > 0 ? 'var(--warning)' : 'inherit' }}>
            <AlertTriangle size={16} /> Low Stock Alert
          </span>
          <span className="kpi-value" style={{ color: lowStockProducts > 0 ? 'var(--warning)' : 'inherit' }}>
            {lowStockProducts}
          </span>
          <span className="kpi-trend" style={{ color: lowStockProducts > 0 ? 'var(--warning)' : 'var(--color-text-muted)' }}>
            {lowStockProducts > 0 ? 'Needs restock soon' : 'All stock levels healthy'}
          </span>
        </div>

        <div className="card kpi-card">
          <span className="card-title"><TrendingUp size={16} /> Est. Stock Margin</span>
          <span className="kpi-value">
            {products.length > 0 
              ? `${Math.round(products.reduce((acc, p) => acc + (p.selling_price - p.cost_price), 0) / products.length / (products.reduce((acc, p) => acc + p.selling_price, 0) / products.length || 1) * 100)}%`
              : '0%'}
          </span>
          <span className="kpi-trend" style={{ color: 'var(--success)' }}>
            Average product markup
          </span>
        </div>

        <div className="card kpi-card">
          <span className="card-title"><DollarSign size={16} /> Inventory Value</span>
          <span className="kpi-value">₱{totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span className="kpi-trend" style={{ color: 'var(--color-text-muted)' }}>
            Calculated at cost price
          </span>
        </div>
      </div>

      {/* Alert Banner for Low Stock */}
      {lowStockProducts > 0 && (
        <div className="alert-banner alert-banner-warning">
          <AlertTriangle size={20} />
          <span>There are <strong>{lowStockProducts}</strong> products currently below or at their reorder levels. Click the &apos;Low Stock&apos; filter below to view them.</span>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="card filter-bar">
        <div className="search-input-wrapper">
          <Search size={18} className="search-icon-inside" />
          <input
            type="text"
            className="input-control"
            placeholder="Search products by name or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="form-label" style={{ margin: 0 }}>Category:</span>
            <select
              className="input-control"
              style={{ width: 'auto', padding: '0.5rem 2rem 0.5rem 1rem' }}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="form-label" style={{ margin: 0 }}>Stock:</span>
            <select
              className="input-control"
              style={{ width: 'auto', padding: '0.5rem 2rem 0.5rem 1rem' }}
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
            >
              <option value="All">All Stocks</option>
              <option value="Low">Low Stock</option>
            </select>
          </div>
        </div>
      </div>

      {/* Products Table */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div style={{ display: 'inline-block', width: '30px', height: '30px', border: '3px solid var(--border-card)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'pulse-glow 1s infinite linear' }} />
          <p style={{ marginTop: '1rem', color: 'var(--color-text-muted)' }}>Loading product catalog...</p>
        </div>
      ) : error ? (
        <div className="card" style={{ padding: '2rem', textAlign: 'center', borderColor: 'var(--danger)' }}>
          <AlertTriangle size={32} style={{ color: 'var(--danger)', marginBottom: '1rem' }} />
          <h3>Failed to Load Products</h3>
          <p style={{ color: 'var(--color-text-muted)', marginTop: '0.5rem' }}>{error}</p>
          <button className="btn btn-secondary" style={{ marginTop: '1rem' }} onClick={fetchProducts}>Retry</button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-muted)' }}>
          <Package size={48} style={{ strokeWidth: 1.5, marginBottom: '1rem' }} />
          <h3>No Products Found</h3>
          <p style={{ marginTop: '0.5rem' }}>Try adjusting your filters or add a new product to get started.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="pos-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Category</th>
                <th>Cost Price</th>
                <th>Selling Price</th>
                <th>Profit Margin</th>
                <th>Stock Level</th>
                <th>Reorder Level</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => {
                const margin = p.selling_price - p.cost_price;
                const isLowStock = p.stock_quantity <= p.reorder_level;
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                    </td>
                    <td>{p.category}</td>
                    <td>₱{p.cost_price.toFixed(2)}</td>
                    <td>₱{p.selling_price.toFixed(2)}</td>
                    <td>
                      <span style={{ color: margin >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                        ₱{margin.toFixed(2)}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${isLowStock ? 'badge-warning' : 'badge-success'}`}>
                        {p.stock_quantity}
                      </span>
                    </td>
                    <td>{p.reorder_level}</td>
                    <td>
                      {p.is_active ? (
                        <span className="badge badge-success" style={{ padding: '0.1rem 0.5rem', fontSize: '0.65rem' }}>Active</span>
                      ) : (
                        <span className="badge badge-danger" style={{ padding: '0.1rem 0.5rem', fontSize: '0.65rem' }}>Inactive</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button 
                        className="btn btn-secondary btn-icon" 
                        onClick={() => handleOpenEditModal(p)}
                        title="Edit Product"
                      >
                        <Edit size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
              <button 
                className="btn btn-secondary btn-icon" 
                style={{ border: 'none', background: 'transparent' }}
                onClick={() => setIsModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={handleFormSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Product Name</label>
                  <input
                    type="text"
                    name="name"
                    required
                    className="input-control"
                    placeholder="e.g. Coke 1.5L"
                    value={formData.name}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Category</label>
                  <input
                    type="text"
                    name="category"
                    className="input-control"
                    placeholder="e.g. Beverages, Snacks"
                    value={formData.category}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Cost Price (₱)</label>
                    <input
                      type="number"
                      name="cost_price"
                      required
                      step="0.01"
                      min="0"
                      className="input-control"
                      placeholder="0.00"
                      value={formData.cost_price}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Selling Price (₱)</label>
                    <input
                      type="number"
                      name="selling_price"
                      required
                      step="0.01"
                      min="0"
                      className="input-control"
                      placeholder="0.00"
                      value={formData.selling_price}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Reorder Alert Level</label>
                    <input
                      type="number"
                      name="reorder_level"
                      min="0"
                      className="input-control"
                      value={formData.reorder_level}
                      onChange={handleInputChange}
                    />
                  </div>

                  {!editingProduct && (
                    <div className="form-group">
                      <label className="form-label">Starting Stock Quantity</label>
                      <input
                        type="number"
                        name="initial_stock"
                        min="0"
                        className="input-control"
                        placeholder="0"
                        value={formData.initial_stock}
                        onChange={handleInputChange}
                      />
                    </div>
                  )}
                </div>

                <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <input
                    type="checkbox"
                    id="is_active"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleInputChange}
                    style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                  />
                  <label htmlFor="is_active" className="form-label" style={{ margin: 0, cursor: 'pointer', textTransform: 'none' }}>
                    This product is active and available for sale
                  </label>
                </div>
              </div>

              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
