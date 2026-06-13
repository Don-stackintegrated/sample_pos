'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Package, 
  ArrowLeftRight, 
  ShoppingCart, 
  Users, 
  BarChart3 
} from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Products', path: '/products', icon: Package },
    { name: 'Stock Movements', path: '/stock', icon: ArrowLeftRight },
    { name: 'Sales / POS', path: '/sales', icon: ShoppingCart },
    { name: 'Customers / Utang', path: '/customers', icon: Users },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
  ];

  return (
    <aside className="sidebar">
      <div className="logo-container">
        <ShoppingCart size={24} style={{ strokeWidth: 2.5 }} />
        <span>Standard + Utang</span>
      </div>
      <nav style={{ flexGrow: 1 }}>
        <ul className="nav-links">
          {menuItems.map((item) => {
            const isActive = pathname === item.path;
            const Icon = item.icon;
            return (
              <li key={item.path} className={`nav-item ${isActive ? 'active' : ''}`}>
                <Link href={item.path}>
                  <Icon size={18} />
                  <span>{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="sidebar-footer">
        <p>POS & Utang v1.0</p>
      </div>
    </aside>
  );
}
