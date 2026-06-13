'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/utils/supabase';
import { 
  BarChart3, 
  TrendingUp, 
  DollarSign, 
  Users, 
  AlertTriangle,
  Package, 
  Calendar,
  ArrowRight
} from 'lucide-react';
import Link from 'next/link';

export default function ReportsPage() {
  const [loading, setLoading] = useState(true);
  const [salesData, setSalesData] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [debtors, setDebtors] = useState([]);
  
  // Aggregate Metrics
  const [metrics, setMetrics] = useState({
    totalSales: 0,
    totalProfit: 0,
    totalDebt: 0,
    avgMargin: 0,
  });

  useEffect(() => {
    fetchReports();
  }, []);

  async function fetchReports() {
    setLoading(true);
    try {
      // 1. Fetch sales
      const { data: sales, error: salesErr } = await supabase
        .from('sales')
        .select(`
          quantity,
          total_amount,
          profit,
          created_at,
          products (
            name,
            category
          )
        `)
        .order('created_at', { ascending: true });

      if (salesErr) throw salesErr;

      // 2. Fetch products
      const { data: products, error: prodErr } = await supabase
        .from('products')
        .select('*');

      if (prodErr) throw prodErr;

      // 3. Fetch debtors (balances > 0)
      const { data: customerBalances, error: custErr } = await supabase
        .from('customer_balances')
        .select('*')
        .gt('total_balance', 0)
        .order('total_balance', { ascending: false });

      if (custErr) throw custErr;

      // --- CALCULATIONS ---

      // A. Aggregate stats
      let totalSalesSum = 0;
      let totalProfitSum = 0;
      sales?.forEach((s) => {
        totalSalesSum += parseFloat(s.total_amount) || 0;
        totalProfitSum += parseFloat(s.profit) || 0;
      });

      const totalDebtSum = customerBalances?.reduce((acc, c) => acc + c.total_balance, 0) || 0;
      const avgMarginVal = totalSalesSum > 0 ? (totalProfitSum / totalSalesSum) * 100 : 0;

      // B. Daily Sales and Profit (last 7 days of entries)
      const dailyMap = {};
      sales?.forEach((sale) => {
        const dateObj = new Date(sale.created_at);
        // Format as Short Month + Day (e.g., "Jun 13")
        const dateKey = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        if (!dailyMap[dateKey]) {
          dailyMap[dateKey] = { date: dateKey, sales: 0, profit: 0, rawDate: dateObj };
        }
        dailyMap[dateKey].sales += parseFloat(sale.total_amount) || 0;
        dailyMap[dateKey].profit += parseFloat(sale.profit) || 0;
      });

      // Sort chronologically and take last 7 days
      const sortedDaily = Object.values(dailyMap)
        .sort((a, b) => a.rawDate - b.rawDate)
        .slice(-7);

      // C. Top Selling Products
      const productMap = {};
      sales?.forEach((sale) => {
        const name = sale.products?.name || 'Unknown Product';
        const category = sale.products?.category || 'General';
        
        if (!productMap[name]) {
          productMap[name] = { name, category, quantity: 0, revenue: 0, profit: 0 };
        }
        productMap[name].quantity += sale.quantity;
        productMap[name].revenue += parseFloat(sale.total_amount) || 0;
        productMap[name].profit += parseFloat(sale.profit) || 0;
      });

      const sortedProducts = Object.values(productMap)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);

      // D. Low Stock
      const lowStockList = products?.filter((p) => p.stock_quantity <= p.reorder_level) || [];

      // Save to States
      setMetrics({
        totalSales: totalSalesSum,
        totalProfit: totalProfitSum,
        totalDebt: totalDebtSum,
        avgMargin: avgMarginVal,
      });
      setSalesData(sortedDaily);
      setTopProducts(sortedProducts);
      setLowStock(lowStockList);
      setDebtors(customerBalances || []);
    } catch (err) {
      console.error('Error generating reports:', err.message);
    } finally {
      setLoading(false);
    }
  }

  // Calculate SVG Chart Dimensions
  const chartHeight = 200;
  const chartWidth = 600;
  const padding = 40;
  const maxVal = Math.max(...salesData.map((d) => d.sales), 1000) * 1.1; // Add 10% ceiling buffer

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>Analytics & Reports</h1>
          <p>Gain insights on your daily performance, margins, outstanding debts, and inventory needs.</p>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '5rem', margin: 'auto' }}>
          <div style={{ display: 'inline-block', width: '36px', height: '36px', border: '3px solid var(--border-card)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'pulse-glow 1s infinite linear' }} />
          <p style={{ marginTop: '1rem', color: 'var(--color-text-muted)', fontSize: '0.95rem' }}>Compiling business reports...</p>
        </div>
      ) : (
        <>
          {/* KPI Dashboard Metrics */}
          <div className="kpi-grid">
            <div className="card kpi-card">
              <span className="card-title"><DollarSign size={16} /> All-Time Revenue</span>
              <span className="kpi-value">₱{metrics.totalSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              <span className="kpi-trend" style={{ color: 'var(--color-text-muted)' }}>
                Gross sales recorded in system
              </span>
            </div>

            <div className="card kpi-card">
              <span className="card-title"><TrendingUp size={16} /> Net Profit</span>
              <span className="kpi-value" style={{ color: 'var(--success)' }}>
                ₱{metrics.totalProfit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
              <span className="kpi-trend" style={{ color: 'var(--success)' }}>
                Overall markup earnings
              </span>
            </div>

            <div className="card kpi-card">
              <span className="card-title"><BarChart3 size={16} /> Avg Net Margin</span>
              <span className="kpi-value">{metrics.avgMargin.toFixed(1)}%</span>
              <span className="kpi-trend" style={{ color: 'var(--secondary)' }}>
                Average profit percentage
              </span>
            </div>

            <div className="card kpi-card" style={{ borderColor: metrics.totalDebt > 0 ? 'var(--danger-glow)' : undefined }}>
              <span className="card-title" style={{ color: metrics.totalDebt > 0 ? 'var(--danger)' : 'inherit' }}>
                <Users size={16} /> Collectible Utang
              </span>
              <span className="kpi-value" style={{ color: metrics.totalDebt > 0 ? 'var(--danger)' : 'inherit' }}>
                ₱{metrics.totalDebt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
              <span className="kpi-trend" style={{ color: 'var(--color-text-muted)' }}>
                Outstanding debt awaiting payment
              </span>
            </div>
          </div>

          {/* Chart Section */}
          <div className="card" style={{ padding: '2rem' }}>
            <h2 className="card-title" style={{ marginBottom: '1.5rem' }}><Calendar size={18} /> Performance History (Daily Sales vs Profit)</h2>
            
            {salesData.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-muted)' }}>
                <BarChart3 size={48} style={{ strokeWidth: 1.2, marginBottom: '1rem', opacity: 0.4 }} />
                <p>Not enough transaction history to render charts.</p>
                <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Record sales on different dates to generate daily comparison logs.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {/* SVG Chart Container */}
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <svg 
                    viewBox={`0 0 ${chartWidth} ${chartHeight}`} 
                    style={{ width: '100%', minWidth: '500px', height: 'auto', display: 'block' }}
                  >
                    {/* Y-Axis Grid Lines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                      const y = padding + (1 - ratio) * (chartHeight - 2 * padding);
                      const labelVal = ratio * maxVal;
                      return (
                        <g key={i}>
                          <line 
                            x1={padding * 1.5} 
                            y1={y} 
                            x2={chartWidth - padding} 
                            y2={y} 
                            stroke="var(--border-card)" 
                            strokeWidth="1" 
                            strokeDasharray="4 4"
                          />
                          <text 
                            x={padding * 1.3} 
                            y={y + 4} 
                            fill="var(--color-text-muted)" 
                            fontSize="9" 
                            textAnchor="end"
                          >
                            ₱{labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : labelVal.toFixed(0)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Chart Bars */}
                    {salesData.map((d, index) => {
                      const colWidth = (chartWidth - 2.5 * padding) / salesData.length;
                      const xBase = padding * 1.8 + index * colWidth;
                      
                      // Sales bar height
                      const salesBarHt = (d.sales / maxVal) * (chartHeight - 2 * padding);
                      const salesY = chartHeight - padding - salesBarHt;
                      
                      // Profit bar height
                      const profitBarHt = (d.profit / maxVal) * (chartHeight - 2 * padding);
                      const profitY = chartHeight - padding - profitBarHt;

                      const barWidth = Math.min(22, colWidth * 0.35);

                      return (
                        <g key={index}>
                          {/* Sales Bar (Indigo) */}
                          <rect
                            x={xBase - barWidth * 0.7}
                            y={salesY}
                            width={barWidth}
                            height={salesBarHt}
                            fill="var(--primary)"
                            rx="3"
                            opacity="0.85"
                          >
                            <title>Sales ({d.date}): ₱{d.sales.toFixed(2)}</title>
                          </rect>

                          {/* Profit Bar (Emerald Success) */}
                          <rect
                            x={xBase + barWidth * 0.7}
                            y={profitY}
                            width={barWidth}
                            height={profitBarHt}
                            fill="var(--success)"
                            rx="3"
                            opacity="0.85"
                          >
                            <title>Profit ({d.date}): ₱{d.profit.toFixed(2)}</title>
                          </rect>

                          {/* X-Axis Labels */}
                          <text
                            x={xBase}
                            y={chartHeight - padding + 18}
                            fill="var(--color-text-muted)"
                            fontSize="10"
                            fontWeight="500"
                            textAnchor="middle"
                          >
                            {d.date}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bottom Baseline X-Axis */}
                    <line 
                      x1={padding * 1.5} 
                      y1={chartHeight - padding} 
                      x2={chartWidth - padding} 
                      y2={chartHeight - padding} 
                      stroke="var(--border-card)" 
                      strokeWidth="1.5"
                    />
                  </svg>
                </div>
                
                {/* Chart Legend */}
                <div style={{ display: 'flex', gap: '2rem', marginTop: '1.25rem', fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: 'var(--primary)', borderRadius: '3px' }} />
                    <span style={{ fontWeight: 600 }}>Daily Gross Sales</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: 'var(--success)', borderRadius: '3px' }} />
                    <span style={{ fontWeight: 600 }}>Daily Net Profit</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Analytics Lists Sections */}
          <div className="dashboard-grid">
            
            {/* Top Products Rank */}
            <div className="card">
              <h2 className="card-title" style={{ color: 'var(--secondary)' }}>
                <Package size={18} /> Top Products Catalog
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
                Your best sellers, ranked by total quantity sold.
              </p>

              {topProducts.length === 0 ? (
                <p style={{ color: 'var(--color-text-muted)', padding: '1rem 0', fontSize: '0.85rem' }}>No products transactions yet.</p>
              ) : (
                <div className="table-container">
                  <table className="pos-table" style={{ fontSize: '0.85rem' }}>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Category</th>
                        <th style={{ textAlign: 'center' }}>Units</th>
                        <th style={{ textAlign: 'right' }}>Profit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProducts.map((p, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600 }}>{p.name}</td>
                          <td>{p.category}</td>
                          <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{p.quantity}</td>
                          <td style={{ textAlign: 'right', color: 'var(--success)', fontWeight: 600 }}>
                            ₱{p.profit.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Debtor utang leaderboard list */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <h2 className="card-title" style={{ color: 'var(--danger)' }}>
                <Users size={18} /> Outstanding Debts List
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
                Customers with active balances, ranked by highest debt.
              </p>

              {debtors.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--success)', padding: '2.5rem 0', margin: 'auto' }}>
                  <Users size={36} style={{ strokeWidth: 1.5, marginBottom: '0.5rem', opacity: 0.8 }} />
                  <p style={{ fontWeight: 600 }}>No Debts Owed!</p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>All store credits have been fully paid off.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '250px', overflowY: 'auto' }}>
                  {debtors.map((d) => (
                    <div 
                      key={d.id} 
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
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{d.name}</div>
                        {d.contact_number && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                            {d.contact_number}
                          </span>
                        )}
                      </div>
                      
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: 800, color: 'var(--danger)', fontSize: '1rem' }}>
                          ₱{d.total_balance.toFixed(2)}
                        </span>
                        <Link 
                          href="/customers"
                          style={{ 
                            display: 'block', 
                            fontSize: '0.75rem', 
                            color: 'var(--primary)', 
                            marginTop: '0.15rem' 
                          }}
                        >
                          View Ledger
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Low Stock Audit Report */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h2 className="card-title" style={{ color: lowStock.length > 0 ? 'var(--warning)' : 'inherit', margin: 0 }}>
                <AlertTriangle size={18} /> Low Stock Audit Summary
              </h2>
              {lowStock.length > 0 && (
                <Link href="/stock" className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}>
                  <span>Restock Panel</span> <ArrowRight size={12} />
                </Link>
              )}
            </div>
            
            {lowStock.length === 0 ? (
              <p style={{ color: 'var(--success)', fontSize: '0.85rem', padding: '1rem 0' }}>
                All active inventory items are healthy and above reorder limits.
              </p>
            ) : (
              <div className="table-container">
                <table className="pos-table" style={{ fontSize: '0.85rem' }}>
                  <thead>
                    <tr>
                      <th>Product Name</th>
                      <th>Category</th>
                      <th>Cost Price</th>
                      <th style={{ textAlign: 'center' }}>In Stock</th>
                      <th style={{ textAlign: 'center' }}>Min Limit</th>
                      <th style={{ textAlign: 'right' }}>Investment Owed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStock.map((p) => {
                      const minRestockQty = Math.max(1, p.reorder_level * 3 - p.stock_quantity); // estimate standard restock size
                      const costToRestock = p.cost_price * minRestockQty;

                      return (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 600 }}>{p.name}</td>
                          <td>{p.category}</td>
                          <td>₱{p.cost_price.toFixed(2)}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span className={`badge ${p.stock_quantity <= 0 ? 'badge-danger' : 'badge-warning'}`} style={{ padding: '0.1rem 0.45rem', fontSize: '0.7rem' }}>
                              {p.stock_quantity}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>{p.reorder_level}</td>
                          <td style={{ textAlign: 'right', color: 'var(--color-text-muted)' }}>
                            ₱{costToRestock.toFixed(2)} <span style={{ fontSize: '0.7rem' }}>(est. +{minRestockQty})</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
