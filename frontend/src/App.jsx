import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import PolicyHoldersPage from './pages/PolicyHoldersPage';
import PremiumPaymentPage from './pages/PremiumPaymentPage';
import InstallmentsPage from './pages/InstallmentsPage';
import DueDatesPage from './pages/DueDatesPage';
import ReceiptsPage from './pages/ReceiptsPage';
import PaymentHistoryPage from './pages/PaymentHistoryPage';
import ReconciliationPage from './pages/ReconciliationPage';
import ReportsPage from './pages/ReportsPage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/policy-holders" element={<ProtectedRoute><PolicyHoldersPage /></ProtectedRoute>} />
              <Route path="/premium-payment" element={<ProtectedRoute><PremiumPaymentPage /></ProtectedRoute>} />
              <Route path="/installments" element={<ProtectedRoute><InstallmentsPage /></ProtectedRoute>} />
              <Route path="/due-dates" element={<ProtectedRoute><DueDatesPage /></ProtectedRoute>} />
              <Route path="/receipts" element={<ProtectedRoute><ReceiptsPage /></ProtectedRoute>} />
              <Route path="/payment-history" element={<ProtectedRoute><PaymentHistoryPage /></ProtectedRoute>} />
              <Route path="/reconciliation" element={<ProtectedRoute><ReconciliationPage /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
