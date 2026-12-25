import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Download,
  FileText,
  Scale,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatINRPlain, formatDate, exportToCSV, exportTablePDF } from '../utils/format';
import RoleNotice from '../components/RoleNotice';
import StatusBadge from '../components/StatusBadge';
import StatCard from '../components/StatCard';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function ReconciliationPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    receiptNumber: '',
    policyNumber: '',
    bankReference: '',
    paymentMethod: 'Bank Transfer',
    bankAmount: '',
    discrepancyType: 'None',
    notes: '',
  });

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [adjustedBankAmount, setAdjustedBankAmount] = useState('');

  const allowed = user?.role === 'Admin' || user?.role === 'Cashier';

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await api.get(`/reconciliations?${params.toString()}`);
      setRecords(res.data || []);
      setSummary(res.summary || {});
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, showToast]);

  useEffect(() => {
    if (allowed) loadRecords();
  }, [allowed, loadRecords]);

  if (!allowed) {
    return <RoleNotice currentRole={user?.role} requiredRoles="Admin or Cashier" feature="Bank Reconciliation & Discrepancy Resolution" />;
  }

  const handleRunAuto = async () => {
    setRunning(true);
    try {
      const res = await api.post('/reconciliations/run');
      showToast(res.message);
      loadRecords();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/reconciliations/manual', {
        ...manualForm,
        bankAmount: Number(manualForm.bankAmount || 0),
      });
      showToast(res.message);
      setManualOpen(false);
      setManualForm({ receiptNumber: '', policyNumber: '', bankReference: '', paymentMethod: 'Bank Transfer', bankAmount: '', discrepancyType: 'None', notes: '' });
      loadRecords();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openResolve = (rec) => {
    setResolveTarget(rec);
    setResolutionNote('');
    setAdjustedBankAmount(rec.systemAmount || rec.bankAmount);
  };

  const handleResolve = async () => {
    if (!resolveTarget) return;
    try {
      const res = await api.patch(`/reconciliations/${resolveTarget._id}/resolve`, {
        resolutionNote,
        adjustedBankAmount: adjustedBankAmount !== '' ? Number(adjustedBankAmount) : undefined,
      });
      showToast(res.message);
      setResolveTarget(null);
      loadRecords();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExportCSV = () => {
    exportToCSV(
      'reconciliation-report.csv',
      ['Batch', 'Date', 'Receipt #', 'Policy #', 'Bank Ref', 'System Amount', 'Bank Amount', 'Difference', 'Type', 'Status', 'Notes'],
      records.map((r) => [
        r.batchCode,
        formatDate(r.statementDate),
        r.receiptNumber || 'MISSING',
        r.policyNumber,
        r.bankReference,
        r.systemAmount,
        r.bankAmount,
        r.difference,
        r.discrepancyType,
        r.status,
        r.resolutionNote || r.notes,
      ])
    );
    showToast('Reconciliation report exported to CSV');
  };

  const handleExportPDF = () => {
    exportTablePDF({
      title: 'Bank Reconciliation & Discrepancy Report',
      subtitle: `Total Matched: ${summary.matchedCount || 0} | Open Discrepancies: ${summary.discrepancyCount || 0} | Resolved: ${summary.resolvedCount || 0}`,
      filename: 'reconciliation-report.pdf',
      summaryItems: [
        { label: 'System Total', value: formatINRPlain(summary.totalSystemAmount || 0) },
        { label: 'Bank Total', value: formatINRPlain(summary.totalBankAmount || 0) },
        { label: 'Open Variance', value: formatINRPlain(summary.unresolvedVariance || 0) },
      ],
      headers: ['Batch', 'Receipt #', 'Bank Ref', 'System', 'Bank', 'Diff', 'Type', 'Status'],
      rows: records.map((r) => [
        r.batchCode,
        r.receiptNumber || 'MISSING',
        r.bankReference || '—',
        formatINRPlain(r.systemAmount),
        formatINRPlain(r.bankAmount),
        formatINRPlain(r.difference),
        r.discrepancyType,
        r.status,
      ]),
    });
    showToast('Reconciliation report exported to PDF');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Bank Reconciliation & Discrepancies</h2>
          <p>Match system receipts against bank statements and resolve variances</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={handleExportCSV}><Download size={15} /> CSV</button>
          <button className="btn btn-secondary" onClick={handleExportPDF}><FileText size={15} /> PDF</button>
          <button className="btn btn-soft" onClick={() => setManualOpen(true)}><Plus size={15} /> Log Bank Entry</button>
          <button className="btn btn-primary" onClick={handleRunAuto} disabled={running}>
            <Play size={15} /> {running ? 'Running...' : `Run Auto-Match (${summary.pendingPaymentsCount || 0})`}
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard label="Matched Entries" value={summary.matchedCount || 0} meta="Zero variance verified" icon={CheckCircle2} variant="green" />
        <StatCard label="Open Discrepancies" value={summary.discrepancyCount || 0} meta={`Variance: ${formatINR(summary.unresolvedVariance || 0)}`} icon={AlertTriangle} variant="red" />
        <StatCard label="Resolved Items" value={summary.resolvedCount || 0} meta="Audited & closed" icon={Scale} variant="blue" />
        <StatCard label="Unchecked Payments" value={summary.pendingPaymentsCount || 0} meta="Awaiting next recon batch" icon={Play} variant="amber" />
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Search batch, receipt #, policy #, bank ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 165 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            <option value="Discrepancy">Discrepancy Only</option>
            <option value="Matched">Matched</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : records.length === 0 ? (
          <EmptyState icon={Scale} title="No reconciliation records found" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Batch / Date</th>
                  <th>Receipt / Policy</th>
                  <th>Bank Reference</th>
                  <th className="text-right">System</th>
                  <th className="text-right">Bank</th>
                  <th className="text-right">Diff</th>
                  <th>Type / Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <div className="mono cell-primary">{r.batchCode}</div>
                      <div className="cell-secondary">{formatDate(r.statementDate)}</div>
                    </td>
                    <td>
                      <div className="mono cell-primary">{r.receiptNumber || <span style={{ color: '#dc2626' }}>MISSING</span>}</div>
                      <div className="cell-secondary mono">{r.policyNumber || '—'}</div>
                    </td>
                    <td>
                      <div className="mono">{r.bankReference || '—'}</div>
                      <div className="cell-secondary">{r.paymentMethod}</div>
                    </td>
                    <td className="text-right tabular">{formatINR(r.systemAmount)}</td>
                    <td className="text-right tabular">{formatINR(r.bankAmount)}</td>
                    <td className="text-right tabular" style={{ fontWeight: 700, color: r.difference === 0 ? 'var(--brand-primary)' : '#dc2626' }}>
                      {formatINR(r.difference)}
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                      {r.discrepancyType !== 'None' && (
                        <div className="cell-secondary" style={{ marginTop: 3 }}>{r.discrepancyType}</div>
                      )}
                    </td>
                    <td className="text-right">
                      {r.status === 'Discrepancy' ? (
                        <button className="btn btn-primary btn-sm" onClick={() => openResolve(r)}>
                          Resolve
                        </button>
                      ) : (
                        <span className="cell-secondary" title={r.resolutionNote || r.notes}>
                          {r.resolvedBy ? `By ${r.resolvedBy.name}` : 'Verified'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Manual Entry Modal */}
      <Modal
        isOpen={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Log Bank Statement Entry"
        subtitle="Compare a bank settlement line against system receipts"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setManualOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="manual-recon-form" type="submit">Log & Check Match</button>
          </>
        }
      >
        <form id="manual-recon-form" onSubmit={handleManualSubmit} className="form-grid">
          <div className="form-group">
            <label className="form-label">Receipt # (leave blank if missing in system)</label>
            <input className="form-control mono" value={manualForm.receiptNumber} onChange={(e) => setManualForm({ ...manualForm, receiptNumber: e.target.value })} placeholder="RCP-..." />
          </div>
          <div className="form-group">
            <label className="form-label">Policy #</label>
            <input className="form-control mono" value={manualForm.policyNumber} onChange={(e) => setManualForm({ ...manualForm, policyNumber: e.target.value })} placeholder="LIC-..." />
          </div>
          <div className="form-group">
            <label className="form-label">Bank Reference / UTR</label>
            <input className="form-control mono" value={manualForm.bankReference} onChange={(e) => setManualForm({ ...manualForm, bankReference: e.target.value })} placeholder="NEFT..." />
          </div>
          <div className="form-group">
            <label className="form-label">Bank Settled Amount (₹) *</label>
            <input type="number" min="0" required className="form-control tabular" value={manualForm.bankAmount} onChange={(e) => setManualForm({ ...manualForm, bankAmount: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Payment Method</label>
            <select className="form-control" value={manualForm.paymentMethod} onChange={(e) => setManualForm({ ...manualForm, paymentMethod: e.target.value })}>
              <option>Bank Transfer</option>
              <option>UPI</option>
              <option>Net Banking</option>
              <option>Card</option>
              <option>Cheque</option>
              <option>Cash</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Discrepancy Type (auto-detected if None)</label>
            <select className="form-control" value={manualForm.discrepancyType} onChange={(e) => setManualForm({ ...manualForm, discrepancyType: e.target.value })}>
              <option>None</option>
              <option>Amount Mismatch</option>
              <option>Missing in Bank</option>
              <option>Missing in System</option>
              <option>Duplicate Entry</option>
              <option>Cheque Bounce</option>
            </select>
          </div>
          <div className="form-group full">
            <label className="form-label">Notes</label>
            <textarea className="form-control" rows={2} value={manualForm.notes} onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Resolve Discrepancy Modal */}
      <Modal
        isOpen={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Resolve Discrepancy — ${resolveTarget?.discrepancyType || ''}`}
        subtitle={`Receipt: ${resolveTarget?.receiptNumber || 'Missing'} | System: ${formatINR(resolveTarget?.systemAmount)} | Bank: ${formatINR(resolveTarget?.bankAmount)}`}
        size="sm"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setResolveTarget(null)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleResolve}>Mark Resolved</button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: 14 }}>
          {resolveTarget?.notes && (
            <div className="email-preview">
              <strong>Flagged Note:</strong> {resolveTarget.notes}
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Reconciled Bank Amount (₹)</label>
            <input type="number" className="form-control tabular" value={adjustedBankAmount} onChange={(e) => setAdjustedBankAmount(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Resolution Note *</label>
            <textarea className="form-control" rows={3} value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} placeholder="Describe how this discrepancy was verified & resolved..." />
          </div>
        </div>
      </Modal>
    </div>
  );
}
