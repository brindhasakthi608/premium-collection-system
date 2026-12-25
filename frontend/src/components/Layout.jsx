import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  Users,
  CreditCard,
  CalendarRange,
  BellRing,
  Receipt,
  History,
  Scale,
  BarChart3,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Bell,
  Mail,
  MessageSquare,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../api/client';
import { formatDateTime, getInitials } from '../utils/format';
import StatusBadge from './StatusBadge';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, section: 'Overview' },
  { to: '/policy-holders', label: 'Policy Holders', icon: Users, section: 'Operations' },
  { to: '/premium-payment', label: 'Premium Payment', icon: CreditCard, section: 'Operations', roles: ['Admin', 'Cashier'] },
  { to: '/installments', label: 'Installment Tracking', icon: CalendarRange, section: 'Operations' },
  { to: '/due-dates', label: 'Due Dates', icon: BellRing, section: 'Operations' },
  { to: '/receipts', label: 'Receipts', icon: Receipt, section: 'Records' },
  { to: '/payment-history', label: 'Payment History', icon: History, section: 'Records' },
  { to: '/reconciliation', label: 'Reconciliation', icon: Scale, section: 'Audit & Analytics', roles: ['Admin', 'Cashier'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, section: 'Audit & Analytics' },
];

const PAGE_META = {
  '/': { title: 'Dashboard', subtitle: 'Daily collections, dues overview & analytics' },
  '/policy-holders': { title: 'Policy Holders', subtitle: 'Manage insured members, plans & payment history' },
  '/premium-payment': { title: 'Premium Payment', subtitle: 'Single & bulk premium collection with instant receipts' },
  '/installments': { title: 'Installment Tracking', subtitle: 'Installment schedules, progress & payment statuses' },
  '/due-dates': { title: 'Due Dates & Reminders', subtitle: 'Grace periods, late fee preview & email/SMS alerts' },
  '/receipts': { title: 'Receipts', subtitle: 'Generate, preview, print & download official receipts' },
  '/payment-history': { title: 'Payment History', subtitle: 'Complete transaction ledger with filters & exports' },
  '/reconciliation': { title: 'Reconciliation', subtitle: 'Bank statement matching, discrepancies & audit report' },
  '/reports': { title: 'Reports', subtitle: 'Collection, aging due & reconciliation exports' },
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);

  const meta = PAGE_META[location.pathname] || { title: 'Premium Collection System', subtitle: 'WD-LIC-003' };

  const loadNotifications = useCallback(async () => {
    try {
      setNotifLoading(true);
      const res = await api.get('/notifications');
      setNotifications(res.data || []);
    } catch {
      // silent
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  const unreadCount = notifications.filter((n) => n.status !== 'Read').length;

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, status: 'Read' } : n)));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Group nav items by section
  const sections = [];
  for (const item of NAV_ITEMS) {
    let section = sections.find((s) => s.title === item.section);
    if (!section) {
      section = { title: item.section, items: [] };
      sections.push(section);
    }
    section.items.push(item);
  }

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`sidebar ${mobileOpen ? 'open' : ''} no-print`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <ShieldCheck size={22} />
          </div>
          <div className="brand-text">
            <strong>ShieldLife PCS</strong>
            <span>WD-LIC-003</span>
          </div>
          <button
            className="icon-btn mobile-menu-btn"
            style={{ marginLeft: 'auto', width: 32, height: 32 }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <div key={section.title}>
              <div className="nav-section-label">{section.title}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                const restricted = item.roles && !item.roles.includes(user?.role);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {restricted && <span className="nav-badge">Lock</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-mini-card">
            <div className="avatar">{getInitials(user?.name)}</div>
            <div className="user-mini-info">
              <strong>{user?.name}</strong>
              <span>{user?.role} • {user?.employeeId || 'Staff'}</span>
            </div>
            <button
              className="icon-btn"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              style={{ width: 34, height: 34 }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="topbar-title">{meta.title}</h1>
              <p className="topbar-subtitle">{meta.subtitle}</p>
            </div>
          </div>

          <div className="topbar-right">
            <span className="role-pill">{user?.role}</span>
            <button
              className="icon-btn"
              onClick={toggleDarkMode}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="icon-btn"
              onClick={() => {
                setNotifOpen(true);
                loadNotifications();
              }}
              title="Simulated Email & SMS Notifications"
              aria-label="Notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && <span className="icon-btn-dot" />}
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={15} />
              <span className="hide-xs">Logout</span>
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>

      {/* Simulated Notifications Drawer */}
      {notifOpen && (
        <div className="drawer-backdrop no-print" onClick={() => setNotifOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Notifications & Reminders</h3>
                <div className="cell-secondary">Simulated email & SMS dispatch log ({unreadCount} unread)</div>
              </div>
              <button className="icon-btn" onClick={() => setNotifOpen(false)} aria-label="Close notifications">
                <X size={17} />
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {notifLoading ? (
                <div className="spinner-wrap"><div className="spinner" /></div>
              ) : notifications.length === 0 ? (
                <div className="empty-state">
                  <Bell size={32} />
                  <h4>No notifications yet</h4>
                  <p>Sent payment reminders and receipt emails appear here.</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n._id}
                    className="notif-item"
                    style={{ opacity: n.status === 'Read' ? 0.72 : 1 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5, gap: 8 }}>
                      <span className="badge badge-info">
                        {n.channel === 'SMS' ? <MessageSquare size={11} /> : <Mail size={11} />}
                        {n.channel} • {n.category}
                      </span>
                      <StatusBadge status={n.status} />
                    </div>
                    <div className="cell-primary" style={{ fontSize: 13 }}>{n.subject}</div>
                    <div className="cell-secondary" style={{ marginTop: 2 }}>
                      To: {n.recipientName} ({n.recipientContact})
                    </div>
                    <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '7px 0 8px' }}>
                      {n.message}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="cell-secondary">{formatDateTime(n.sentAt)}</span>
                      {n.status !== 'Read' && (
                        <button className="btn btn-soft btn-sm" onClick={() => handleMarkRead(n._id)}>
                          <CheckCheck size={13} /> Mark read
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
