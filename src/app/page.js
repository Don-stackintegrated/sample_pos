'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/utils/supabase';
import { 
  DollarSign, 
  TrendingUp, 
  Users, 
  AlertTriangle, 
  ShoppingCart, 
  Plus, 
  Package, 
  ArrowRight,
  TrendingDown
} from 'lucide-react';

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    todaySales: 0,
    todayProfit: 0,
    totalUtang: 0,
    lowStockCount: 0,
  });
  const [topSellers, setTopSellers] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [recentSales, setRecentSales] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    setLoading(true);
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = today.toISOString();

      // 1. Fetch sales recorded today
      const { data: salesToday, error: salesErr } = await supabase
        .from('sales')
        .select('total_amount, profit')
        .gte('created_at', todayStr);

      if (salesErr) throw salesErr;

      let salesSum = 0;
      let profitSum = 0;
      salesToday?.forEach((s) => {
        salesSum += parseFloat(s.total_amount) || 0;
        profitSum += parseFloat(s.profit) || 0;
      });

      // 2. Fetch customer balances view to sum total unpaid utang
      const { data: balances, error: balErr } = await supabase
        .from('customer_balances')
        .select('total_balance');

      if (balErr) throw balErr;
      const totalUtangSum = balances?.reduce((acc, c) => acc + (parseFloat(c.total_balance) || 0), 0) || 0;

      // 3. Fetch products to check low stock
      const { data: products, error: prodErr } = await supabase
        .from('products')
        .select('id, name, category, stock_quantity, reorder_level, cost_price, selling_price')
        .eq('is_active', true);

      if (prodErr) throw prodErr;
      
      const lowStockList = products?.filter((p) => p.stock_quantity <= p.reorder_level) || [];
      const lowStockCountVal = lowStockList.length;

      // 4. Fetch last 5 sales with product names
      const { data: lastSales, error: lastSalesErr } = await supabase
        .from('sales')
        .select(`
          id,
          quantity,
          total_amount,
          created_at,
          payment_type,
          products (
            name
          )
        `)
        .order('created_at', { ascending: false })
        .limit(5);

      if (lastSalesErr) throw lastSalesErr;

      // 5. Fetch ALL sales to group and calculate top products (in memory)
      const { data: allSales, error: allSalesErr } = await supabase
        .from('sales')
        .select(`
          quantity,
          total_amount,
          product_id,
          products (
            name,
            category
          )
        `);

      if (allSalesErr) throw allSalesErr;

      const productSalesMap = {};
      allSales?.forEach((sale) => {
        const prodId = sale.product_id;
        const name = sale.products?.name || 'Unknown Item';
        const category = sale.products?.category || 'General';
        
        if (!productSalesMap[prodId]) {
          productSalesMap[prodId] = { name, category, quantity: 0, revenue: 0 };
        }
        productSalesMap[prodId].quantity += sale.quantity;
        productSalesMap[prodId].revenue += parseFloat(sale.total_amount) || 0;
      });

      const sortedSellers = Object.values(productSalesMap)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);

      // Save states
      setStats({
        todaySales: salesSum,
        todayProfit: profitSum,
        totalUtang: totalUtangSum,
        lowStockCount: lowStockCountVal,
      });
      setTopSellers(sortedSellers);
      setLowStockItems(lowStockList.slice(0, 5)); // show top 5 low stock items
      setRecentSales(lastSales || []);
    } catch (err) {
      console.error('Error loading dashboard stats:', err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Page Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Store Dashboard</h1>
          <p>Welcome back! Here is a summary of today&apos;s store metrics and alerts.</p>
        </div>
        <div className="header-actions">
          <Link href="/sales" className="btn btn-primary">
            <ShoppingCart size={18} />
            <span>New Transaction</span>
          </Link>
          <Link href="/stock" className="btn btn-secondary">
            <Plus size={18} />
            <span>Restock Inventory</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '5rem', margin: 'auto' }}>
          <div style={{ display: 'inline-block', width: '36px', height: '36px', border: '3px solid var(--border-card)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'pulse-glow 1s infinite linear' }} />
          <p style={{ marginTop: '1rem', color: 'var(--color-text-muted)', fontSize: '0.95rem' }}>Loading store dashboard...</p>
        </div>
      ) : (
        <>
          {/* KPI Dashboard Grid */}
          <div className="kpi-grid">
            <div className="card kpi-card">
              <span className="card-title"><DollarSign size={16} /> Today&apos;s Sales</span>
              <span className="kpi-value">₱{stats.todaySales.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              <span className="kpi-trend" style={{ color: 'var(--secondary)' }}>
                Total cash & credit received today
              </span>
            </div>

            <div className="card kpi-card" style={{ borderColor: stats.todayProfit >= 0 ? undefined : 'var(--danger-glow)' }}>
              <span className="card-title"><TrendingUp size={16} /> Today&apos;s Profit</span>
              <span className="kpi-value" style={{ color: stats.todayProfit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                ₱{stats.todayProfit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
              <span className="kpi-trend" style={{ color: 'var(--success)' }}>
                Sales net margins computed today
              </span>
            </div>

            <div className="card kpi-card" style={{ borderColor: stats.totalUtang > 0 ? 'var(--danger-glow)' : undefined }}>
              <span className="card-title" style={{ color: stats.totalUtang > 0 ? 'var(--danger)' : 'inherit' }}>
                <Users size={16} /> Total Unpaid Utang
              </span>
              <span className="kpi-value" style={{ color: stats.totalUtang > 0 ? 'var(--danger)' : 'inherit' }}>
                ₱{stats.totalUtang.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
              <span className="kpi-trend" style={{ color: 'var(--color-text-muted)' }}>
                Total store credit owed by customers
              </span>
            </div>

            <div className="card kpi-card" style={{ borderColor: stats.lowStockCount > 0 ? 'var(--warning-glow)' : undefined }}>
              <span className="card-title" style={{ color: stats.lowStockCount > 0 ? 'var(--warning)' : 'inherit' }}>
                <AlertTriangle size={16} /> Low-Stock Alerts
              </span>
              <span className="kpi-value" style={{ color: stats.lowStockCount > 0 ? 'var(--warning)' : 'inherit' }}>
                {stats.lowStockCount}
              </span>
              <span className="kpi-trend" style={{ color: stats.lowStockCount > 0 ? 'var(--warning)' : 'var(--color-text-muted)' }}>
                {stats.lowStockCount > 0 ? 'Products require restocking' : 'All stocks healthy'}
              </span>
            </div>
          </div>

          {/* Primary Columns Grid */}
          <div className="dashboard-grid">
            
            {/* Left Column: Top Sellers & Recent Logs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              
              {/* Top Selling Products */}
              <div className="card">
                <h2 className="card-title" style={{ color: 'var(--secondary)' }}>
                  <TrendingUp size={18} /> Best-Selling Products
                </h2>
                
                {topSellers.length === 0 ? (
                  <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', padding: '1rem 0' }}>
                    No product checkout recorded yet.
                  </p>
                ) : (
                  <div className="table-container" style={{ marginTop: '0.75rem' }}>
                    <table className="pos-table" style={{ fontSize: '0.9rem' }}>
                      <thead>
                        <tr>
                          <th>Product Name</th>
                          <th>Category</th>
                          <th style={{ textAlign: 'center' }}>Units Sold</th>
                          <th style={{ textAlign: 'right' }}>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {topSellers.map((item, idx) => (
                          <tr key={idx}>
                            <td style={{ fontWeight: 600 }}>{item.name}</td>
                            <td>{item.category}</td>
                            <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{item.quantity}</td>
                            <td style={{ textAlign: 'right', color: 'var(--secondary)' }}>
                              ₱{item.revenue.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recent Sales log */}
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h2 className="card-title" style={{ margin: 0 }}>
                    <ShoppingCart size={18} /> Recent Sales Log
                  </h2>
                  <Link href="/reports" style={{ fontSize: '0.8rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span>All Reports</span> <ArrowRight size={12} />
                  </Link>
                </div>

                {recentSales.length === 0 ? (
                  <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', padding: '1.5rem 0', textAlign: 'center' }}>
                    No sales recorded today. Go to POS screen to capture checkouts.
                  </p>
                ) : (
                  <div className="table-container" style={{ marginTop: '0.5rem' }}>
                    <table className="pos-table" style={{ fontSize: '0.85rem' }}>
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Product</th>
                          <th style={{ textAlign: 'center' }}>Qty</th>
                          <th>Method</th>
                          <th style={{ textAlign: 'right' }}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentSales.map((s) => (
                          <tr key={s.id}>
                            <td style={{ color: 'var(--color-text-muted)' }}>
                              {new Date(s.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td style={{ fontWeight: 600 }}>{s.products?.name || 'Deleted Product'}</td>
                            <td style={{ textAlign: 'center' }}>{s.quantity}</td>
                            <td>
                              <span className={`badge ${s.payment_type === 'utang' ? 'badge-danger' : 'badge-success'}`} style={{ fontSize: '0.6rem', padding: '0.1rem 0.35rem' }}>
                                {s.payment_type}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 700 }}>
                              ₱{s.total_amount.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>

            {/* Right Column: Low Stock Alert Warning List */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              
              <div className="card" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <h2 className="card-title" style={{ color: stats.lowStockCount > 0 ? 'var(--warning)' : 'inherit' }}>
                  <AlertTriangle size={18} /> Low Stock Roster
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '1rem', lineHeight: '1.3' }}>
                  Products that have fallen below their safety buffer thresholds. Restock immediately to prevent sales disruptions.
                </p>

                {lowStockItems.length === 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexGrow: 1, padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                    <Package size={40} style={{ color: 'var(--success)', opacity: 0.7, marginBottom: '0.75rem' }} />
                    <p style={{ fontWeight: 500, color: 'var(--color-text)' }}>All Levels Stable</p>
                    <p style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>No active catalog items are currently low on stock.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', flexGrow: 1 }}>
                    {lowStockItems.map((p) => (
                      <div 
                        key={p.id} 
                        style={{ 
                          backgroundColor: 'hsla(222, 47%, 6%, 0.8)', 
                          border: '1px solid var(--border-card)', 
                          borderRadius: 'var(--radius-md)', 
                          padding: '0.75rem 1rem', 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center' 
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{p.name}</div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                            Reorder Threshold: {p.reorder_level}
                          </span>
                        </div>
                        
                        <div style={{ textAlign: 'right' }}>
                          <span 
                            className={`badge ${p.stock_quantity <= 0 ? 'badge-danger' : 'badge-warning'}`}
                            style={{ padding: '0.2rem 0.5rem', fontWeight: 700, fontSize: '0.75rem', display: 'inline-block', minWidth: '35px', textAlign: 'center' }}
                          >
                            {p.stock_quantity} Left
                          </span>
                          <Link 
                            href="/stock"
                            style={{ 
                              display: 'block', 
                              fontSize: '0.75rem', 
                              color: 'var(--primary)', 
                              marginTop: '0.25rem',
                              fontWeight: 500
                            }}
                          >
                            Restock
                          </Link>
                        </div>
                      </div>
                    ))}
                    
                    {stats.lowStockCount > 5 && (
                      <Link 
                        href="/products" 
                        style={{ 
                          display: 'block', 
                          textAlign: 'center', 
                          fontSize: '0.8rem', 
                          color: 'var(--primary)', 
                          marginTop: '0.5rem',
                          fontWeight: 600
                        }}
                      >
                        View all {stats.lowStockCount} items
                      </Link>
                    )}
                  </div>
                )}
              </div>

            </div>

          </div>
        </>
      )}
    </>
  );
}
