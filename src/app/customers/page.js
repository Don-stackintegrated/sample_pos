'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/utils/supabase';
import { 
  Users, 
  Search, 
  Plus, 
  DollarSign, 
  History, 
  Phone, 
  PlusCircle, 
  CheckCircle,
  AlertTriangle,
  X 
} from 'lucide-react';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form states
  const [customerForm, setCustomerForm] = useState({
    name: '',
    contact_number: '',
  });
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    notes: 'Credit Payment',
  });

  useEffect(() => {
    fetchCustomers();
  }, []);

  useEffect(() => {
    if (selectedCustomer) {
      fetchCustomerHistory(selectedCustomer.id);
    }
  }, [selectedCustomer]);

  async function fetchCustomers() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('customer_balances')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setCustomers(data || []);

      // Re-sync selected customer to update balance indicator
      if (selectedCustomer) {
        const updatedSelected = data.find((c) => c.id === selectedCustomer.id);
        if (updatedSelected) {
          setSelectedCustomer(updatedSelected);
        }
      }
    } catch (err) {
      console.error('Error fetching customers:', err.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchCustomerHistory(customerId) {
    setHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from('utang_transactions')
        .select('*')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setHistory(data || []);
    } catch (err) {
      console.error('Error fetching history:', err.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  // Handle Add Customer manual
  const handleCustomerSubmit = async (e) => {
    e.preventDefault();
    if (!customerForm.name.trim()) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('customers')
        .insert([
          { 
            name: customerForm.name.trim(), 
            contact_number: customerForm.contact_number.trim() || null 
          }
        ]);

      if (error) throw error;

      setCustomerForm({ name: '', contact_number: '' });
      setIsCustomerModalOpen(false);
      await fetchCustomers();
      alert('Customer successfully added!');
    } catch (err) {
      alert('Error adding customer: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Handle Record Payment manual
  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    const payAmt = parseFloat(paymentForm.amount);
    if (isNaN(payAmt) || payAmt <= 0) {
      alert('Please enter a valid positive payment amount.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('utang_transactions')
        .insert([
          {
            customer_id: selectedCustomer.id,
            type: 'payment',
            amount: payAmt,
            notes: paymentForm.notes.trim() || 'Credit Payment',
          }
        ]);

      if (error) throw error;

      setPaymentForm({ amount: '', notes: 'Credit Payment' });
      setIsPaymentModalOpen(false);
      
      // Refresh rosters and local history
      await fetchCustomers();
      await fetchCustomerHistory(selectedCustomer.id);
      
      alert('Payment recorded successfully!');
    } catch (err) {
      alert('Error recording payment: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Filter customers roster
  const filteredCustomers = customers.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalOutstandingUtang = customers.reduce((acc, c) => acc + (c.total_balance || 0), 0);

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Customer Utang Ledger</h1>
          <p>Track outstanding store credits, register client payments, and review balance history.</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={() => setIsCustomerModalOpen(true)}>
            <Plus size={18} />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Panel */}
      <div className="kpi-grid">
        <div className="card kpi-card" style={{ borderColor: totalOutstandingUtang > 0 ? 'var(--danger-glow)' : undefined }}>
          <span className="card-title" style={{ color: totalOutstandingUtang > 0 ? 'var(--danger)' : 'inherit' }}>
            <DollarSign size={16} /> Total Unpaid Utang
          </span>
          <span className="kpi-value" style={{ color: totalOutstandingUtang > 0 ? 'var(--danger)' : 'inherit' }}>
            ₱{totalOutstandingUtang.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </span>
          <span className="kpi-trend" style={{ color: 'var(--color-text-muted)' }}>
            Accumulated credit debt across all clients
          </span>
        </div>

        <div className="card kpi-card">
          <span className="card-title"><Users size={16} /> Total Indebted Customers</span>
          <span className="kpi-value">
            {customers.filter((c) => c.total_balance > 0).length}
          </span>
          <span className="kpi-trend" style={{ color: 'var(--color-text-muted)' }}>
            Out of {customers.length} registered customers
          </span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="pos-layout">
        
        {/* Left Hand Column: Customers Roster List */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '500px' }}>
          <div className="search-input-wrapper" style={{ maxWidth: '100%' }}>
            <Search size={18} className="search-icon-inside" />
            <input
              type="text"
              className="input-control"
              placeholder="Search customer by name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', margin: 'auto' }}>
              <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid var(--border-card)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'pulse-glow 1s infinite linear' }} />
              <p style={{ marginTop: '0.5rem', color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>Loading customers...</p>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', margin: 'auto', color: 'var(--color-text-muted)' }}>
              <Users size={36} style={{ strokeWidth: 1.5, marginBottom: '0.5rem', opacity: 0.5 }} />
              <p>No customers found.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '450px', overflowY: 'auto', paddingRight: '0.25rem' }}>
              {filteredCustomers.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                const hasDebt = c.total_balance > 0;
                
                return (
                  <div
                    key={c.id}
                    className={`pos-product-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedCustomer(c)}
                    style={{
                      textAlign: 'left',
                      minHeight: 'auto',
                      padding: '0.85rem 1.25rem',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderLeftWidth: hasDebt ? '3px' : '1px',
                      borderLeftColor: hasDebt ? 'var(--danger)' : undefined,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{c.name}</div>
                      {c.contact_number && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
                          <Phone size={10} /> {c.contact_number}
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div 
                        style={{ 
                          fontSize: '1.05rem', 
                          fontWeight: 800, 
                          color: hasDebt ? 'var(--danger)' : 'var(--success)' 
                        }}
                      >
                        ₱{c.total_balance.toFixed(2)}
                      </div>
                      <span style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)' }}>Balance</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Hand Column: Detailed Ledger History */}
        <div className="card" style={{ minHeight: '500px', display: 'flex', flexDirection: 'column' }}>
          {selectedCustomer ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', height: '100%', flexGrow: 1 }}>
              
              {/* Customer Header Detail Box */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', paddingBottom: '1.25rem', borderBottom: '1px solid var(--border-card)' }}>
                <div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>{selectedCustomer.name}</h2>
                  {selectedCustomer.contact_number && (
                    <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Phone size={14} /> {selectedCustomer.contact_number}
                    </p>
                  )}
                  <p style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                    Registered: {new Date(selectedCustomer.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Debt:</span>
                    <span style={{ fontSize: '1.5rem', fontWeight: 850, color: selectedCustomer.total_balance > 0 ? 'var(--danger)' : 'var(--success)' }}>
                      ₱{selectedCustomer.total_balance.toFixed(2)}
                    </span>
                  </div>

                  {selectedCustomer.total_balance > 0 && (
                    <button className="btn btn-success" style={{ padding: '0.45rem 1rem', fontSize: '0.8rem' }} onClick={() => setIsPaymentModalOpen(true)}>
                      <PlusCircle size={14} />
                      <span>Record Payment</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Transactions Ledger Log */}
              <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h3 className="card-title" style={{ margin: 0 }}><History size={16} /> Transaction Ledger</h3>
                
                {historyLoading ? (
                  <div style={{ textAlign: 'center', padding: '3rem', margin: 'auto' }}>
                    <div style={{ display: 'inline-block', width: '20px', height: '20px', border: '2px solid var(--border-card)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'pulse-glow 1s infinite linear' }} />
                    <p style={{ marginTop: '0.5rem', color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>Loading logs...</p>
                  </div>
                ) : history.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', margin: 'auto', color: 'var(--color-text-muted)' }}>
                    <CheckCircle size={32} style={{ color: 'var(--success)', marginBottom: '0.5rem', opacity: 0.7 }} />
                    <p>No credit transactions on file.</p>
                    <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>All clear! This customer has zero transaction logs.</p>
                  </div>
                ) : (
                  <div className="table-container" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                    <table className="pos-table" style={{ fontSize: '0.85rem' }}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Type</th>
                          <th>Amount</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((tx) => {
                          const isCredit = tx.type === 'credit';
                          return (
                            <tr key={tx.id}>
                              <td>
                                <div style={{ fontWeight: 500 }}>
                                  {new Date(tx.created_at).toLocaleDateString()}
                                </div>
                                <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                                  {new Date(tx.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </td>
                              <td>
                                <span className={`badge ${isCredit ? 'badge-danger' : 'badge-success'}`} style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>
                                  {isCredit ? 'Credit (Debt)' : 'Payment'}
                                </span>
                              </td>
                              <td style={{ fontWeight: 700, color: isCredit ? 'var(--danger)' : 'var(--success)' }}>
                                {isCredit ? '+' : '-'}₱{tx.amount.toFixed(2)}
                              </td>
                              <td style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>
                                {tx.notes || '-'}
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
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '380px', color: 'var(--color-text-muted)', textAlign: 'center', margin: 'auto' }}>
              <History size={48} style={{ strokeWidth: 1.2, marginBottom: '1rem', opacity: 0.3 }} />
              <h3>Select a Customer</h3>
              <p style={{ fontSize: '0.85rem', maxWidth: '220px', marginTop: '0.5rem' }}>
                Choose a customer from the roster list on the left to examine their outstanding credit details and transaction history.
              </p>
            </div>
          )}
        </div>

      </div>

      {/* Add Customer Modal */}
      {isCustomerModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Add Customer Profile</h2>
              <button 
                className="btn btn-secondary btn-icon" 
                style={{ border: 'none', background: 'transparent' }}
                onClick={() => setIsCustomerModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCustomerSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Customer Name</label>
                  <input
                    type="text"
                    required
                    className="input-control"
                    placeholder="e.g. Cardo Dalisay"
                    value={customerForm.name}
                    onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Contact Number (Optional)</label>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="e.g. 0917-123-4567"
                    value={customerForm.contact_number}
                    onChange={(e) => setCustomerForm({ ...customerForm, contact_number: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setIsCustomerModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Add Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {isPaymentModalOpen && selectedCustomer && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Record Utang Payment</h2>
              <button 
                className="btn btn-secondary btn-icon" 
                style={{ border: 'none', background: 'transparent' }}
                onClick={() => setIsPaymentModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit}>
              <div className="modal-body">
                <div style={{ backgroundColor: 'hsla(222, 47%, 6%, 0.8)', padding: '0.75rem 1rem', border: '1px solid var(--border-card)', borderRadius: 'var(--radius-md)', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}>Remaining Debt:</span>
                  <span style={{ fontWeight: 'bold', color: 'var(--danger)' }}>₱{selectedCustomer.total_balance.toFixed(2)}</span>
                </div>

                <div className="form-group">
                  <label className="form-label">Payment Amount (₱)</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    max={selectedCustomer.total_balance}
                    className="input-control"
                    placeholder="0.00"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
                    Maximum payment cannot exceed current balance.
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">Payment Description / Notes</label>
                  <input
                    type="text"
                    className="input-control"
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setIsPaymentModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-success"
                  disabled={saving}
                >
                  {saving ? 'Recording...' : 'Submit Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
