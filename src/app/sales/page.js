'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/utils/supabase';
import { 
  ShoppingCart, 
  Search, 
  UserPlus, 
  Users, 
  Check, 
  AlertTriangle, 
  X,
  CreditCard
} from 'lucide-react';

export default function SalesPage() {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Search filter for products
  const [searchTerm, setSearchTerm] = useState('');

  // Checkout Form State
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [quantity, setQuantity] = useState('1');
  const [paymentType, setPaymentType] = useState('cash'); // cash, utang
  const [customerId, setCustomerId] = useState('');
  
  // Quick Add Customer Inline State
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerContact, setNewCustomerContact] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      // 1. Fetch active products
      const { data: prodData, error: prodErr } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (prodErr) throw prodErr;
      setProducts(prodData || []);

      // 2. Fetch customers list
      const { data: custData, error: custErr } = await supabase
        .from('customers')
        .select('id, name')
        .order('name', { ascending: true });

      if (custErr) throw custErr;
      setCustomers(custData || []);
    } catch (err) {
      console.error('Error fetching checkout data:', err.message);
    } finally {
      setLoading(false);
    }
  }

  // Handle Quick Add Customer inline
  const handleAddCustomerSubmit = async (e) => {
    e.preventDefault();
    if (!newCustomerName.trim()) return;

    setAddingCustomer(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .insert([
          { 
            name: newCustomerName.trim(), 
            contact_number: newCustomerContact.trim() || null 
          }
        ])
        .select();

      if (error) throw error;
      
      const created = data?.[0];
      if (created) {
        // Update local customer list and pre-select the new customer
        setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        setCustomerId(created.id);
        
        // Reset state
        setNewCustomerName('');
        setNewCustomerContact('');
        setShowAddCustomer(false);
      }
    } catch (err) {
      alert('Error creating customer: ' + err.message);
    } finally {
      setAddingCustomer(false);
    }
  };

  const handleProductSelect = (product) => {
    setSelectedProduct(product);
    setQuantity('1'); // Reset qty to 1 when product changes
  };

  const handleSaleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const qtyVal = parseInt(quantity);
    if (isNaN(qtyVal) || qtyVal <= 0) {
      alert('Please enter a valid quantity.');
      return;
    }

    if (paymentType === 'utang' && !customerId) {
      alert('Please select a customer for Utang payment.');
      return;
    }

    setSubmitting(true);
    try {
      // Prepare payload (Triggers will auto-calculate profit, record stock movement and customer debt)
      const payload = {
        product_id: selectedProduct.id,
        quantity: qtyVal,
        selling_price: selectedProduct.selling_price,
        cost_price: selectedProduct.cost_price,
        payment_type: paymentType,
        customer_id: paymentType === 'utang' ? customerId : null,
      };

      const { error: saleErr } = await supabase
        .from('sales')
        .insert([payload]);

      if (saleErr) throw saleErr;

      // Show success toast
      setSuccessMsg(`Recorded sale for ${qtyVal}x ${selectedProduct.name}!`);
      setTimeout(() => setSuccessMsg(''), 4000);

      // Reset transaction form
      setSelectedProduct(null);
      setQuantity('1');
      setPaymentType('cash');
      setCustomerId('');

      // Refresh product lists to update remaining stock quantity
      await fetchData();
    } catch (err) {
      alert('Failed to record sale: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter products by search query
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const calculateTotal = () => {
    if (!selectedProduct) return 0;
    const qty = parseInt(quantity) || 0;
    return selectedProduct.selling_price * qty;
  };

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Record a Sale</h1>
          <p>Quick Point of Sale interface. Select product, type quantity, and save.</p>
        </div>
      </div>

      {/* Success Toast Notification */}
      {successMsg && (
        <div className="alert-banner alert-banner-success" style={{ backgroundColor: 'var(--success-glow)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.3)', animation: 'fadeIn 0.2s ease-out' }}>
          <Check size={20} />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="pos-layout">
        {/* Left Side: Product Selector Grid */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '620px' }}>
          <div className="search-input-wrapper" style={{ maxWidth: '100%' }}>
            <Search size={18} className="search-icon-inside" />
            <input
              type="text"
              className="input-control"
              placeholder="Search product to sell..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', margin: 'auto' }}>
              <div style={{ display: 'inline-block', width: '30px', height: '30px', border: '3px solid var(--border-card)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'pulse-glow 1s infinite linear' }} />
              <p style={{ marginTop: '1rem', color: 'var(--color-text-muted)' }}>Loading products...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', margin: 'auto', color: 'var(--color-text-muted)' }}>
              <ShoppingCart size={40} style={{ strokeWidth: 1.5, marginBottom: '0.5rem', opacity: 0.5 }} />
              <p>No products match your search.</p>
            </div>
          ) : (
            <div className="product-selector-grid">
              {filteredProducts.map((p) => {
                const isSelected = selectedProduct?.id === p.id;
                const isOut = p.stock_quantity <= 0;
                const isLow = p.stock_quantity <= p.reorder_level;

                return (
                  <div
                    key={p.id}
                    className={`pos-product-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleProductSelect(p)}
                    style={{
                      borderColor: isOut ? 'rgba(239, 68, 68, 0.3)' : undefined,
                      opacity: isOut ? 0.6 : 1,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.25rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={p.name}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: '0.5rem' }}>
                        {p.category}
                      </div>
                    </div>
                    
                    <div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--secondary)', marginBottom: '0.25rem' }}>
                        ₱{p.selling_price.toFixed(2)}
                      </div>
                      <div style={{ fontSize: '0.7rem' }}>
                        {isOut ? (
                          <span style={{ color: 'var(--danger)', fontWeight: 600 }}>OUT OF STOCK</span>
                        ) : isLow ? (
                          <span style={{ color: 'var(--warning)' }}>Stock: {p.stock_quantity} (Low)</span>
                        ) : (
                          <span style={{ color: 'var(--success)' }}>Stock: {p.stock_quantity}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Checkout Form Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card" style={{ minHeight: '400px' }}>
            <h2 className="card-title"><ShoppingCart size={18} /> Checkout Panel</h2>

            {selectedProduct ? (
              <form onSubmit={handleSaleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', height: '100%' }}>
                {/* Product Summary */}
                <div style={{ backgroundColor: 'hsla(222, 47%, 6%, 0.8)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-card)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>Item Selected:</span>
                    <span style={{ fontWeight: 'bold' }}>{selectedProduct.name}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>Selling Price:</span>
                    <span style={{ color: 'var(--secondary)', fontWeight: 600 }}>₱{selectedProduct.selling_price.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>Available Stock:</span>
                    <span style={{ color: selectedProduct.stock_quantity <= 0 ? 'var(--danger)' : 'inherit' }}>
                      {selectedProduct.stock_quantity} units
                    </span>
                  </div>
                </div>

                {/* Quantity Input */}
                <div className="form-group">
                  <label className="form-label">Quantity to Sell</label>
                  <input
                    type="number"
                    name="quantity"
                    required
                    min="1"
                    className="input-control"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                  {parseInt(quantity) > selectedProduct.stock_quantity && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--warning)', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                      <AlertTriangle size={12} />
                      <span>Warning: Selling amount exceeds current stock levels.</span>
                    </div>
                  )}
                </div>

                {/* Payment Type Selection */}
                <div className="form-group">
                  <label className="form-label">Payment Method</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <button
                      type="button"
                      className={`btn ${paymentType === 'cash' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setPaymentType('cash')}
                    >
                      Cash Payment
                    </button>
                    <button
                      type="button"
                      className={`btn ${paymentType === 'utang' ? 'btn-danger' : 'btn-secondary'}`}
                      onClick={() => setPaymentType('utang')}
                      style={{
                        backgroundColor: paymentType === 'utang' ? 'var(--danger)' : undefined,
                        borderColor: paymentType === 'utang' ? 'transparent' : undefined,
                        boxShadow: paymentType === 'utang' ? '0 0 10px var(--danger-glow)' : undefined
                      }}
                    >
                      Add to Utang
                    </button>
                  </div>
                </div>

                {/* Customer Autocomplete for Utang */}
                {paymentType === 'utang' && (
                  <div className="form-group" style={{ animation: 'fadeIn 0.2s ease-out' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="form-label">Select Customer</label>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '0.15rem 0.5rem', fontSize: '0.75rem', borderRadius: 'var(--radius-sm)' }}
                        onClick={() => setShowAddCustomer(!showAddCustomer)}
                      >
                        <UserPlus size={12} style={{ marginRight: '0.25rem' }} />
                        {showAddCustomer ? 'Cancel' : 'Quick Add'}
                      </button>
                    </div>

                    {/* Inline Quick Add Customer Form */}
                    {showAddCustomer ? (
                      <div style={{ padding: '0.75rem', backgroundColor: 'hsla(222, 47%, 4%, 0.8)', border: '1px solid var(--border-card)', borderRadius: 'var(--radius-md)', marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <input
                          type="text"
                          className="input-control"
                          placeholder="Customer Name (required)"
                          style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                          value={newCustomerName}
                          onChange={(e) => setNewCustomerName(e.target.value)}
                        />
                        <input
                          type="text"
                          className="input-control"
                          placeholder="Contact No. (optional)"
                          style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                          value={newCustomerContact}
                          onChange={(e) => setNewCustomerContact(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-success"
                          style={{ width: '100%', padding: '0.4rem', fontSize: '0.8rem' }}
                          onClick={handleAddCustomerSubmit}
                          disabled={addingCustomer}
                        >
                          {addingCustomer ? 'Saving...' : 'Add & Select Customer'}
                        </button>
                      </div>
                    ) : (
                      <select
                        required
                        className="input-control"
                        value={customerId}
                        onChange={(e) => setCustomerId(e.target.value)}
                        style={{ marginTop: '0.25rem' }}
                      >
                        <option value="">-- Choose customer --</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {/* Pricing summary */}
                <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border-card)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <span style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>Grand Total</span>
                    <span style={{ fontSize: '1.75rem', fontWeight: 850, color: 'var(--secondary)' }}>
                      ₱{calculateTotal().toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  
                  <button 
                    type="submit" 
                    className="btn btn-primary" 
                    style={{ width: '100%', padding: '0.85rem', fontSize: '1rem' }}
                    disabled={submitting}
                  >
                    {submitting ? 'Recording Sale...' : 'Record Transaction'}
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '280px', color: 'var(--color-text-muted)', textAlign: 'center' }}>
                <ShoppingCart size={48} style={{ strokeWidth: 1.2, marginBottom: '1rem', opacity: 0.3 }} />
                <h3>No Product Selected</h3>
                <p style={{ fontSize: '0.85rem', maxWidth: '200px', marginTop: '0.5rem' }}>
                  Click a product from the list on the left to begin compiling this transaction.
                </p>
              </div>
            )}
          </div>

          {/* Quick Stats Helper */}
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderColor: 'var(--border-glow)' }}>
            <CreditCard size={24} style={{ color: 'var(--secondary)' }} />
            <div style={{ fontSize: '0.85rem' }}>
              <strong style={{ display: 'block', color: 'var(--color-text)' }}>Utang Credit System</strong>
              <span style={{ color: 'var(--color-text-muted)' }}>Saving an Utang sale automatically references the customer record, logs the credit history, and adjusts their balance in real-time.</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
