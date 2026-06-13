'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/utils/supabase';
import { 
  ArrowUpDown, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Settings, 
  PlusCircle, 
  AlertTriangle 
} from 'lucide-react';

export default function StockMovementsPage() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    product_id: '',
    type: 'stock_in', // stock_in, adjustment
    quantity: '',
    notes: '',
  });

  // Filters State
  const [typeFilter, setTypeFilter] = useState('All');
  const [productFilter, setProductFilter] = useState('All');

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      // 1. Fetch active products for dropdown
      const { data: prodData, error: prodErr } = await supabase
        .from('products')
        .select('id, name, stock_quantity')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (prodErr) throw prodErr;
      setProducts(prodData || []);

      // 2. Fetch movements with product names
      const { data: movData, error: movErr } = await supabase
        .from('stock_movements')
        .select(`
          id,
          type,
          quantity,
          notes,
          created_at,
          products (
            name
          )
        `)
        .order('created_at', { ascending: false })
        .limit(100);

      if (movErr) throw movErr;
      setMovements(movData || []);
    } catch (err) {
      console.error('Error fetching data:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const { product_id, type, quantity, notes } = formData;
    
    if (!product_id) {
      alert('Please select a product.');
      return;
    }

    const qtyNumber = parseInt(quantity);
    if (isNaN(qtyNumber) || qtyNumber === 0) {
      alert('Please enter a valid non-zero quantity.');
      return;
    }

    // If stock_in, quantity must be positive
    if (type === 'stock_in' && qtyNumber < 0) {
      alert('Stock In quantity must be positive. Use Adjustment for negative changes.');
      return;
    }

    setSaving(true);
    try {
      const { error: insertErr } = await supabase
        .from('stock_movements')
        .insert([
          {
            product_id,
            type,
            quantity: qtyNumber,
            notes: notes.trim() || null,
          },
        ]);

      if (insertErr) throw insertErr;

      // Reset Form (except product to allow rapid entries for same product)
      setFormData((prev) => ({
        ...prev,
        quantity: '',
        notes: '',
      }));

      // Refresh movements list and stock balances
      await fetchData();
      alert('Stock movement successfully recorded!');
    } catch (err) {
      alert('Error recording stock movement: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Filter movements based on user filters
  const filteredMovements = movements.filter((mov) => {
    const matchesType = typeFilter === 'All' || mov.type === typeFilter;
    const matchesProduct = productFilter === 'All' || mov.products?.name === productFilter;
    return matchesType && matchesProduct;
  });

  // Get unique products that have movements in the loaded history for filter list
  const productsWithMovements = Array.from(
    new Set(movements.map((m) => m.products?.name).filter(Boolean))
  ).sort();

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Stock Movements</h1>
          <p>Add new stock (Stock In) or adjust inventory for write-offs, damages, and corrections.</p>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Left Hand Column: Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <h2 className="card-title"><PlusCircle size={18} /> Record New Movement</h2>
            
            <form onSubmit={handleFormSubmit}>
              <div className="form-group">
                <label className="form-label">Select Product</label>
                <select
                  name="product_id"
                  required
                  className="input-control"
                  value={formData.product_id}
                  onChange={handleInputChange}
                >
                  <option value="">-- Choose a product --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Current Stock: {p.stock_quantity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Movement Type</label>
                  <select
                    name="type"
                    className="input-control"
                    value={formData.type}
                    onChange={handleInputChange}
                  >
                    <option value="stock_in">Stock In (Purchase/Restock)</option>
                    <option value="adjustment">Stock Adjustment (Damaged/Correction)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Quantity</label>
                  <input
                    type="number"
                    name="quantity"
                    required
                    className="input-control"
                    placeholder={formData.type === 'stock_in' ? 'e.g. 10' : 'e.g. -2 or 5'}
                    value={formData.quantity}
                    onChange={handleInputChange}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
                    {formData.type === 'stock_in' 
                      ? 'Positive value increases stock.' 
                      : 'Negative decreases stock (e.g. -2 for damage), positive increases it.'}
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Notes / Supplier</label>
                <textarea
                  name="notes"
                  rows="3"
                  className="input-control"
                  placeholder="e.g. Supplier A, Inv #1042, or 'Damaged during delivery'"
                  value={formData.notes}
                  onChange={handleInputChange}
                  style={{ resize: 'none' }}
                />
              </div>

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', marginTop: '0.5rem' }}
                disabled={saving}
              >
                {saving ? 'Recording...' : 'Record Stock Movement'}
              </button>
            </form>
          </div>

          <div className="card" style={{ borderColor: 'rgba(139, 92, 246, 0.2)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>
              <Settings size={16} /> Auto-Stock Management
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: '0.5rem', lineHeight: '1.4' }}>
              Whenever you save a movement here, the system dynamically calculates the updated product inventory immediately. Restocking items increases the shelf stock, while adjustments allow you to reconcile discrepancies.
            </p>
          </div>
        </div>

        {/* Right Hand Column: Movement Log */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="card" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <h2 className="card-title"><ArrowUpDown size={18} /> Recent History Log</h2>

            {/* History Filters */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              <select
                className="input-control"
                style={{ flexGrow: 1, minWidth: '120px', padding: '0.4rem 1.5rem 0.4rem 0.75rem', fontSize: '0.85rem' }}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="All">All Types</option>
                <option value="stock_in">Stock In</option>
                <option value="sale">Sales</option>
                <option value="adjustment">Adjustments</option>
              </select>

              <select
                className="input-control"
                style={{ flexGrow: 1, minWidth: '120px', padding: '0.4rem 1.5rem 0.4rem 0.75rem', fontSize: '0.85rem' }}
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
              >
                <option value="All">All Products</option>
                {productsWithMovements.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>

            {/* Log Table */}
            {loading ? (
              <div style={{ textAlign: 'center', padding: '2rem', flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ display: 'inline-block', width: '24px', height: '24px', margin: '0 auto', border: '2px solid var(--border-card)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'pulse-glow 1s infinite linear' }} />
                <p style={{ marginTop: '0.5rem', color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>Loading logs...</p>
              </div>
            ) : error ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--danger)' }}>
                <AlertTriangle size={24} style={{ margin: '0 auto 0.5rem' }} />
                <p style={{ fontSize: '0.9rem' }}>Error loading log history</p>
              </div>
            ) : filteredMovements.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-muted)', flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <ArrowUpDown size={36} style={{ strokeWidth: 1, margin: '0 auto 1rem', opacity: 0.5 }} />
                <p style={{ fontSize: '0.9rem' }}>No movements match the filters.</p>
              </div>
            ) : (
              <div className="table-container" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                <table className="pos-table" style={{ fontSize: '0.85rem' }}>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Type</th>
                      <th>Qty</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMovements.map((m) => {
                      let typeBadgeClass = 'badge-success';
                      let Icon = ArrowUpRight;
                      let qtyPrefix = '+';
                      let qtyColor = 'var(--success)';

                      if (m.type === 'sale') {
                        typeBadgeClass = 'badge-success'; // Sales are positive for business but negative for inventory
                        // We will display as custom styling
                        Icon = ArrowDownLeft;
                        qtyPrefix = '';
                        qtyColor = 'var(--color-text-muted)';
                      } else if (m.type === 'adjustment') {
                        typeBadgeClass = 'badge-warning';
                        Icon = ArrowUpDown;
                        qtyPrefix = m.quantity > 0 ? '+' : '';
                        qtyColor = m.quantity > 0 ? 'var(--success)' : 'var(--danger)';
                      } else {
                        // stock_in
                        typeBadgeClass = 'badge-success';
                        Icon = ArrowUpRight;
                        qtyPrefix = '+';
                        qtyColor = 'var(--success)';
                      }

                      return (
                        <tr key={m.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{m.products?.name || 'Deleted Product'}</div>
                            <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                              {new Date(m.created_at).toLocaleDateString()} {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </td>
                          <td>
                            <span 
                              className={`badge`} 
                              style={{ 
                                fontSize: '0.65rem', 
                                padding: '0.1rem 0.4rem',
                                backgroundColor: m.type === 'sale' ? 'rgba(255,255,255,0.05)' : undefined,
                                color: m.type === 'sale' ? 'var(--color-text-muted)' : undefined,
                                borderColor: m.type === 'sale' ? 'var(--border-card)' : undefined
                              }}
                            >
                              {m.type === 'stock_in' ? 'Stock In' : m.type === 'adjustment' ? 'Adjust' : 'Sale'}
                            </span>
                          </td>
                          <td style={{ fontWeight: 'bold', color: qtyColor }}>
                            {qtyPrefix}{m.quantity}
                          </td>
                          <td style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={m.notes}>
                            {m.notes || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
