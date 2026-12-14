import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Home, Settings, QrCode, BookOpen, Users, LogIn } from 'lucide-react';
import './index.css';
import 'bootstrap/dist/css/bootstrap.min.css';

// Components (We will create these)
import Dashboard from './components/Dashboard';
import DistributionCenter from './components/DistributionCenter';
import SettingsPage from './components/SettingsPage';
import StudentsPage from './components/StudentsPage';
import BooksInventory from './components/BooksInventory';
import Reports from './components/Reports';
import PrintBarcodes from './components/PrintBarcodes';
import { Tag, PackageOpen } from 'lucide-react';

const AppLayout = ({ children }) => {
  const location = useLocation();

  const navItems = [
    { path: '/', icon: Home, label: 'الرئيسية' },
    { path: '/distribute', icon: QrCode, label: 'تسليم الكتب' },
    { path: '/students', icon: Users, label: 'الطلاب' },
    { path: '/inventory', icon: PackageOpen, label: 'المخزون' },
    { path: '/barcodes', icon: Tag, label: 'الباركود' },
    { path: '/reports', icon: BookOpen, label: 'التقارير' },
    { path: '/settings', icon: Settings, label: 'الإعدادات' },
  ];

  return (
    <div className="app-container d-flex" dir="rtl">
      {/* Sidebar for Desktop */}
      <aside className="desktop-sidebar d-none d-md-flex flex-column p-3 glass-panel">
        <div className="brand-header text-center mb-4 mt-2">
          <BookOpen size={40} className="text-primary mb-2" />
          <h4 className="fw-bold m-0 gradient-text">تسليم الكتب</h4>
        </div>
        <nav className="flex-grow-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
            >
              <item.icon size={22} className="me-2 ms-3" />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="main-content flex-grow-1">
        {children}
      </main>

      {/* Bottom Navigation for Mobile */}
      <nav className="mobile-bottom-nav d-md-none glass-panel">
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`mobile-nav-item ${location.pathname === item.path ? 'active' : ''}`}
          >
            <item.icon size={24} className="mb-1" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/distribute" element={<DistributionCenter />} />
          <Route path="/students" element={<StudentsPage />} />
          <Route path="/inventory" element={<BooksInventory />} />
          <Route path="/barcodes" element={<PrintBarcodes />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
}
