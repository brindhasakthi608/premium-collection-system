import React, { useState, useEffect, useCallback } from 'react';
import { Search, Eye, Download, Printer, Receipt as ReceiptIcon } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate, exportReceiptPDF } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import ReceiptModal from '../components/ReceiptModal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function ReceiptsPage() {
  const { showToast } = useToast();
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('All');
  const [activeReceipt, setActiveReceipt] = useState(null);

  const loadReceipts = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (method !== 'All') params.set('method', method);
      const res = await api.get(`/receipts?${params.toString()}`);
      setReceipts(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, method, showToast]);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Official Premium Receipts</h2>
          <p>Preview, print, or download PDF copies of generated payment receipts</p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Search receipt #, policy #, holder..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 170 }} value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="All">All Methods</option>
            <option>UPI</option>
            <option>Net Banking</option>
            <option>Card</option>
            <option>Bank Transfer</option>
            <option>Cash</option>
            <option>Cheque</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : receipts.length === 0 ? (
          <EmptyState icon={ReceiptIcon} title="No receipts found" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Receipt #</th>
                  <th>Policy Holder</th>
                  <th>Date</th>
                  <th>Method & Ref</th>
                  <th className="text-right">Total</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((r) => (
                  <tr key={r._id}>
                    <td className="mono cell-primary" style={{ color: 'var(--brand-primary)' }}>{r.receiptNumber}</td>
                    <td>
                      <div className="cell-primary">{r.policyHolder?.fullName}</div>
                      <div className="cell-secondary mono">{r.policyNumber}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.paymentDate)}</td>
                    <td>
                      <div>{r.paymentMethod}</div>
                      <div className="cell-secondary mono">{r.transactionReference || '—'}</div>
                    </td>
                    <td className="text-right tabular cell-primary">{formatINR(r.amount)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="text-right">
                      <div className="action-group">
                        <button className="btn btn-soft btn-sm" onClick={() => setActiveReceipt(r)}>
                          <Eye size={13} /> View / <Printer size={13} /> Print
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => exportReceiptPDF(r)}
                          title="Download PDF receipt"
                        >
                          <Download size={13} /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReceiptModal payment={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
}
