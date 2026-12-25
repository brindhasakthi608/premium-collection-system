import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Download,
  FileText,
  Receipt as ReceiptIcon,
  RotateCcw,
  History,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatINRPlain, formatDate, exportToCSV, exportTablePDF } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import ReceiptModal from '../components/ReceiptModal';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function PaymentHistoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [payments, setPayments] = useState([]);
  const [totals, setTotals] = useState({});
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalCount: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('All');
  const [status, setStatus] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [activeReceipt, setActiveReceipt] = useState(null);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidType, setVoidType] = useState('Voided');
  const [voidReason, setVoidReason] = useState('');

  const loadPayments = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page, limit: 15 });
      if (search.trim()) params.set('search', search.trim());
      if (method !== 'All') params.set('method', method);
      if (status !== 'All') params.set('status', status);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const res = await api.get(`/payments?${params.toString()}`);
      setPayments(res.data || []);
      setTotals(res.totals || {});
      setPagination(res.pagination || { page: 1, totalPages: 1, totalCount: 0 });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, method, status, startDate, endDate, showToast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleVoid = async () => {
    if (!voidTarget) return;
    try {
      const res = await api.patch(`/payments/${voidTarget._id}/void`, {
        status: voidType,
        reason: voidReason || `Marked ${voidType} by Admin`,
      });
      showToast(res.message);
      setVoidTarget(null);
      setVoidReason('');
      loadPayments();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExportCSV = () => {
    exportToCSV(
      'payment-history.csv',
      ['Receipt #', 'Policy #', 'Policy Holder', 'Date', 'Method', 'Reference', 'Base', 'Late Fee', 'GST', 'Total', 'Status', 'Reconciliation'],
      payments.map((p) => [
        p.receiptNumber,
        p.policyNumber,
        p.policyHolder?.fullName || '',
        formatDate(p.paymentDate),
        p.paymentMethod,
        p.transactionReference,
        p.baseAmount,
        p.lateFee,
        p.gstAmount,
        p.amount,
        p.status,
        p.reconciliationStatus,
      ])
    );
    showToast('Payment history exported to CSV');
  };

  const handleExportPDF = () => {
    exportTablePDF({
      title: 'Payment History Ledger',
      subtitle: `Filtered view (${payments.length} displayed rows of ${pagination.totalCount})`,
      filename: 'payment-history.pdf',
      summaryItems: [
        { label: 'Completed Total', value: formatINRPlain(totals.totalAmount || 0) },
        { label: 'Count', value: totals.completedCount || 0 },
        { label: 'Total GST', value: formatINRPlain(totals.totalGst || 0) },
      ],
      headers: ['Receipt #', 'Policy Holder', 'Date', 'Method', 'Base', 'GST', 'Total', 'Status'],
      rows: payments.map((p) => [
        p.receiptNumber,
        `${p.policyHolder?.fullName || ''}\n${p.policyNumber}`,
        formatDate(p.paymentDate),
        p.paymentMethod,
        formatINRPlain(p.baseAmount),
        formatINRPlain(p.gstAmount),
        formatINRPlain(p.amount),
        p.status,
      ]),
    });
    showToast('Payment history exported to PDF');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Payment History Ledger</h2>
          <p>Complete auditable log of all recorded premium transactions</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={handleExportCSV}><Download size={15} /> CSV</button>
          <button className="btn btn-primary" onClick={handleExportPDF}><FileText size={15} /> PDF</button>
        </div>
      </div>

      <div className="card">
        <div className="summary-strip">
          <span>Completed Payments: <strong>{totals.completedCount || 0}</strong></span>
          <span>Gross Collected: <strong>{formatINR(totals.totalAmount || 0)}</strong></span>
          <span>Base Premiums: <strong>{formatINR(totals.totalBase || 0)}</strong></span>
          <span>GST Collected: <strong>{formatINR(totals.totalGst || 0)}</strong></span>
        </div>

        <div className="toolbar">
          <div className="input-with-icon search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Receipt #, policy #, holder, ref..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <select className="form-control" style={{ width: 150 }} value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }}>
            <option value="All">All Methods</option>
            <option>UPI</option>
            <option>Net Banking</option>
            <option>Card</option>
            <option>Bank Transfer</option>
            <option>Cash</option>
            <option>Cheque</option>
          </select>
          <select className="form-control" style={{ width: 140 }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="All">All Statuses</option>
            <option>Completed</option>
            <option>Voided</option>
            <option>Refunded</option>
          </select>
          <input type="date" className="form-control" style={{ width: 145 }} value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} title="From date" />
          <input type="date" className="form-control" style={{ width: 145 }} value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} title="To date" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : payments.length === 0 ? (
          <EmptyState icon={History} title="No matching transactions" />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Receipt #</th>
                    <th>Policy Holder</th>
                    <th>Date</th>
                    <th>Method</th>
                    <th className="text-right">Base + GST</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                    <th>Recon</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td>
                        <div className="mono cell-primary" style={{ color: 'var(--brand-primary)' }}>{p.receiptNumber}</div>
                        {p.isBulkEntry && <span className="badge badge-purple" style={{ marginTop: 3 }}>Bulk</span>}
                      </td>
                      <td>
                        <div className="cell-primary">{p.policyHolder?.fullName}</div>
                        <div className="cell-secondary mono">{p.policyNumber}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(p.paymentDate)}</td>
                      <td>
                        <div>{p.paymentMethod}</div>
                        <div className="cell-secondary mono">{p.transactionReference}</div>
                      </td>
                      <td className="text-right tabular cell-secondary">
                        {formatINR(p.baseAmount)} + {formatINR(p.gstAmount)}
                      </td>
                      <td className="text-right tabular cell-primary">{formatINR(p.amount)}</td>
                      <td><StatusBadge status={p.status} /></td>
                      <td><StatusBadge status={p.reconciliationStatus} /></td>
                      <td className="text-right">
                        <div className="action-group">
                          <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setActiveReceipt(p)} title="View receipt">
                            <ReceiptIcon size={15} />
                          </button>
                          {user?.role === 'Admin' && p.status === 'Completed' && (
                            <button
                              className="icon-btn"
                              style={{ width: 32, height: 32, color: '#dc2626' }}
                              onClick={() => setVoidTarget(p)}
                              title="Void / Refund (Admin only)"
                            >
                              <RotateCcw size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>Showing page {pagination.page} of {pagination.totalPages} ({pagination.totalCount} total records)</span>
              <div className="action-group">
                <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft size={14} /> Prev
                </button>
                <button className="btn btn-secondary btn-sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ReceiptModal payment={activeReceipt} onClose={() => setActiveReceipt(null)} />

      <Modal
        isOpen={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title={`Void / Refund ${voidTarget?.receiptNumber || ''}`}
        subtitle="Admin action — linked installment will revert to unpaid"
        size="sm"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setVoidTarget(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={handleVoid}>Confirm {voidType}</button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Action Type</label>
            <select className="form-control" value={voidType} onChange={(e) => setVoidType(e.target.value)}>
              <option value="Voided">Void Entry</option>
              <option value="Refunded">Mark Refunded</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Reason</label>
            <textarea
              className="form-control"
              rows={3}
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="e.g., Duplicate payment / Cheque dishonoured"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
