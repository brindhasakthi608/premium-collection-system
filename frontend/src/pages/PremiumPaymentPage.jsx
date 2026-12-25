import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  Layers,
  Plus,
  Trash2,
  Upload,
  Download,
  CheckCircle2,
  Receipt,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate, toInputDate, exportToCSV } from '../utils/format';
import RoleNotice from '../components/RoleNotice';
import ReceiptModal from '../components/ReceiptModal';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

const METHODS = ['UPI', 'Net Banking', 'Card', 'Bank Transfer', 'Cash', 'Cheque'];

export default function PremiumPaymentPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState('single'); // single | bulk
  const [policies, setPolicies] = useState([]);
  const [loadingPolicies, setLoadingPolicies] = useState(true);

  // Single payment state
  const [selectedPolicyId, setSelectedPolicyId] = useState(searchParams.get('policyId') || '');
  const [pendingInst, setPendingInst] = useState([]);
  const [selectedInstId, setSelectedInstId] = useState('');
  const [baseAmount, setBaseAmount] = useState('');
  const [lateFee, setLateFee] = useState(0);
  const [includeGst, setIncludeGst] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [transactionReference, setTransactionReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(toInputDate(new Date()));
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState(null);

  // Bulk payment state
  const [bulkRows, setBulkRows] = useState([
    { policyNumber: '', amount: '', paymentMethod: 'UPI', transactionReference: '', remarks: '' },
    { policyNumber: '', amount: '', paymentMethod: 'Bank Transfer', transactionReference: '', remarks: '' },
  ]);
  const [bulkResult, setBulkResult] = useState(null);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const allowed = user?.role === 'Admin' || user?.role === 'Cashier';

  const loadPolicies = useCallback(async () => {
    try {
      setLoadingPolicies(true);
      const res = await api.get('/policy-holders');
      setPolicies(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingPolicies(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (allowed) loadPolicies();
  }, [allowed, loadPolicies]);

  useEffect(() => {
    if (!selectedPolicyId || !allowed) {
      setPendingInst([]);
      setSelectedInstId('');
      return;
    }
    api.get(`/installments/policy/${selectedPolicyId}/pending`)
      .then((res) => {
        const list = res.data || [];
        setPendingInst(list);
        if (list.length > 0) {
          setSelectedInstId(list[0]._id);
          setBaseAmount(list[0].amountDue);
          setLateFee(list[0].lateFee || 0);
        } else if (res.policy) {
          setSelectedInstId('');
          setBaseAmount(res.policy.premiumAmount);
          setLateFee(0);
        }
      })
      .catch(() => {});
  }, [selectedPolicyId, allowed]);

  if (!allowed) {
    return <RoleNotice currentRole={user?.role} requiredRoles="Admin or Cashier" feature="Premium Payment Collection & Bulk Entry" />;
  }

  const selectedPolicy = policies.find((p) => p._id === selectedPolicyId);
  const gstRate = selectedPolicy && (selectedPolicy.planType === 'Term Plan' || selectedPolicy.planType === 'ULIP') ? 0.18 : 0.045;
  const numericBase = Number(baseAmount || 0);
  const numericLate = Number(lateFee || 0);
  const gstAmount = includeGst ? Math.round(numericBase * gstRate) : 0;
  const grandTotal = numericBase + numericLate + gstAmount;

  const handleSelectInst = (id) => {
    setSelectedInstId(id);
    const found = pendingInst.find((i) => i._id === id);
    if (found) {
      setBaseAmount(found.amountDue);
      setLateFee(found.lateFee || 0);
    }
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPolicyId) {
      showToast('Please select a policy holder.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/payments', {
        policyHolderId: selectedPolicyId,
        installmentId: selectedInstId || undefined,
        baseAmount: numericBase,
        lateFee: numericLate,
        includeGst,
        paymentMethod,
        transactionReference,
        paymentDate,
        remarks,
      });
      showToast(res.message);
      setReceiptPayment(res.data);
      setTransactionReference('');
      setRemarks('');
      // Reload pending installments
      const refreshed = await api.get(`/installments/policy/${selectedPolicyId}/pending`);
      setPendingInst(refreshed.data || []);
      if (refreshed.data?.[0]) {
        setSelectedInstId(refreshed.data[0]._id);
        setBaseAmount(refreshed.data[0].amountDue);
        setLateFee(refreshed.data[0].lateFee || 0);
      }
      loadPolicies();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const addBulkRow = () => {
    setBulkRows((prev) => [
      ...prev,
      { policyNumber: '', amount: '', paymentMethod: 'UPI', transactionReference: '', remarks: '' },
    ]);
  };

  const updateBulkRow = (idx, field, val) => {
    setBulkRows((prev) => prev.map((r, i) => {
      if (i !== idx) return r;
      const updated = { ...r, [field]: val };
      if (field === 'policyNumber') {
        const match = policies.find((p) => p.policyNumber === val);
        if (match && !r.amount) updated.amount = match.premiumAmount;
      }
      return updated;
    }));
  };

  const removeBulkRow = (idx) => {
    setBulkRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDownloadTemplate = () => {
    const sample1 = policies[0];
    const sample2 = policies[1];
    exportToCSV(
      'bulk-payment-template.csv',
      ['policyNumber', 'amount', 'paymentMethod', 'transactionReference', 'remarks'],
      [
        [sample1?.policyNumber || 'LIC-24-100101', sample1?.premiumAmount || 12500, 'UPI', 'UPI99887766', 'Batch renewal'],
        [sample2?.policyNumber || 'LIC-24-100102', sample2?.premiumAmount || 18500, 'Bank Transfer', 'NEFT445566', 'Batch renewal'],
      ]
    );
  };

  const handleCSVUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        showToast('CSV file appears empty.', 'warning');
        return;
      }
      const parsed = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        return {
          policyNumber: cols[0] || '',
          amount: cols[1] || '',
          paymentMethod: METHODS.includes(cols[2]) ? cols[2] : 'Bank Transfer',
          transactionReference: cols[3] || '',
          remarks: cols[4] || '',
        };
      }).filter((r) => r.policyNumber);
      if (parsed.length > 0) {
        setBulkRows(parsed);
        showToast(`Loaded ${parsed.length} row(s) from CSV`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleBulkSubmit = async () => {
    const valid = bulkRows.filter((r) => r.policyNumber.trim());
    if (valid.length === 0) {
      showToast('Add at least one policy row first.', 'warning');
      return;
    }
    setBulkSubmitting(true);
    setBulkResult(null);
    try {
      const res = await api.post('/payments/bulk', { entries: valid, includeGst });
      setBulkResult(res);
      showToast(res.message);
      loadPolicies();
    } catch (err) {
      setBulkResult(err.data || null);
      showToast(err.message, 'error');
    } finally {
      setBulkSubmitting(false);
    }
  };

  if (loadingPolicies && policies.length === 0) return <LoadingSpinner />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Premium Payment Collection</h2>
          <p>Record single or bulk renewal premiums with instant GST calculation and receipt generation</p>
        </div>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab-btn ${tab === 'single' ? 'active' : ''}`} onClick={() => setTab('single')}>
            <CreditCard size={15} /> Single Payment
          </button>
          <button className={`tab-btn ${tab === 'bulk' ? 'active' : ''}`} onClick={() => setTab('bulk')}>
            <Layers size={15} /> Bulk Payment Entry
          </button>
        </div>
      </div>

      {tab === 'single' ? (
        <div className="grid-chart-main">
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Collect Premium Payment</h3>
                <p className="card-subtitle">Receipt and simulated email notification are generated immediately</p>
              </div>
            </div>
            <div className="card-body">
              <form onSubmit={handleSingleSubmit} className="form-grid">
                <div className="form-group full">
                  <label className="form-label">Select Policy Holder *</label>
                  <select
                    className="form-control"
                    value={selectedPolicyId}
                    onChange={(e) => setSelectedPolicyId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose a policy holder --</option>
                    {policies.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.policyNumber} — {p.fullName} ({p.planName}) [{p.status}]
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPolicy && pendingInst.length > 0 && (
                  <div className="form-group full">
                    <label className="form-label">Apply to Pending Installment</label>
                    <select className="form-control" value={selectedInstId} onChange={(e) => handleSelectInst(e.target.value)}>
                      {pendingInst.map((i) => (
                        <option key={i._id} value={i._id}>
                          Installment #{i.installmentNumber} — Due {formatDate(i.dueDate)} — {formatINR(i.amountDue)} ({i.status})
                          {i.lateFee > 0 ? ` + Late Fee ${formatINR(i.lateFee)}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Base Premium Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control tabular"
                    value={baseAmount}
                    onChange={(e) => setBaseAmount(e.target.value)}
                    placeholder="e.g., 12500"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Late Fee / Interest (₹)</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control tabular"
                    value={lateFee}
                    onChange={(e) => setLateFee(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Method *</label>
                  <select className="form-control" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    {METHODS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Transaction / Cheque Ref #</label>
                  <input
                    className="form-control mono"
                    value={transactionReference}
                    onChange={(e) => setTransactionReference(e.target.value)}
                    placeholder="Auto-generated if blank"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Date *</label>
                  <input type="date" className="form-control" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
                </div>
                <div className="form-group" style={{ justifyContent: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 18, fontWeight: 600, fontSize: 13 }}>
                    <input type="checkbox" checked={includeGst} onChange={(e) => setIncludeGst(e.target.checked)} />
                    Include GST ({Math.round(gstRate * 100 * 10) / 10}%)
                  </label>
                </div>
                <div className="form-group full">
                  <label className="form-label">Remarks</label>
                  <input
                    className="form-control"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Optional receipt notes..."
                  />
                </div>
                <div className="form-group full" style={{ marginTop: 6 }}>
                  <button type="submit" className="btn btn-primary" style={{ padding: '12px 18px', fontSize: 14.5 }} disabled={submitting}>
                    <Receipt size={17} /> {submitting ? 'Processing Payment...' : `Record Payment & Generate Receipt (${formatINR(grandTotal)})`}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Live Payment Summary Card */}
          <div className="card" style={{ alignSelf: 'start' }}>
            <div className="card-header" style={{ background: 'var(--brand-soft)' }}>
              <h3 className="card-title" style={{ color: 'var(--brand-primary)' }}>Payment Summary</h3>
            </div>
            <div className="card-body">
              {!selectedPolicy ? (
                <p className="cell-secondary">Select a policy holder to preview policy metadata, grace status, and exact payable breakdown.</p>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  <div>
                    <div className="cell-secondary">Policy Holder</div>
                    <strong style={{ fontSize: 15 }}>{selectedPolicy.fullName}</strong>
                    <div className="cell-secondary mono">{selectedPolicy.policyNumber}</div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="cell-secondary">Current Status</span>
                    <StatusBadge status={selectedPolicy.status} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span className="cell-secondary">Plan</span>
                    <strong>{selectedPolicy.planName}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span className="cell-secondary">Frequency / Grace</span>
                    <strong>{selectedPolicy.paymentFrequency} ({selectedPolicy.gracePeriodDays}d)</strong>
                  </div>
                  <hr className="divider" style={{ margin: '6px 0' }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                    <span>Base Premium</span>
                    <strong className="tabular">{formatINR(numericBase)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                    <span>Late Fee</span>
                    <strong className="tabular">{formatINR(numericLate)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                    <span>GST ({includeGst ? `${gstRate * 100}%` : 'Exempt'})</span>
                    <strong className="tabular">{formatINR(gstAmount)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 10, background: 'var(--brand-light)', color: 'var(--brand-primary)', marginTop: 6 }}>
                    <strong style={{ fontSize: 14 }}>Total Payable</strong>
                    <strong className="tabular" style={{ fontSize: 20 }}>{formatINR(grandTotal)}</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Bulk Payment Entry</h3>
              <p className="card-subtitle">Enter multiple renewals at once or upload a CSV batch (max 50 rows)</p>
            </div>
            <div className="header-actions">
              <button className="btn btn-secondary btn-sm" onClick={handleDownloadTemplate}>
                <Download size={14} /> CSV Template
              </button>
              <label className="btn btn-soft btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Import CSV
                <input type="file" accept=".csv" onChange={handleCSVUpload} style={{ display: 'none' }} />
              </label>
              <button className="btn btn-secondary btn-sm" onClick={addBulkRow}>
                <Plus size={14} /> Add Row
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 42 }}>#</th>
                  <th>Policy Number</th>
                  <th style={{ width: 140 }}>Amount (₹)</th>
                  <th style={{ width: 160 }}>Method</th>
                  <th>Reference #</th>
                  <th>Remarks</th>
                  <th style={{ width: 52 }}></th>
                </tr>
              </thead>
              <tbody>
                {bulkRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="cell-secondary">{idx + 1}</td>
                    <td>
                      <select
                        className="form-control"
                        value={row.policyNumber}
                        onChange={(e) => updateBulkRow(idx, 'policyNumber', e.target.value)}
                      >
                        <option value="">-- Select Policy --</option>
                        {policies.map((p) => (
                          <option key={p._id} value={p.policyNumber}>
                            {p.policyNumber} — {p.fullName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-control tabular"
                        value={row.amount}
                        onChange={(e) => updateBulkRow(idx, 'amount', e.target.value)}
                        placeholder="Amount"
                      />
                    </td>
                    <td>
                      <select
                        className="form-control"
                        value={row.paymentMethod}
                        onChange={(e) => updateBulkRow(idx, 'paymentMethod', e.target.value)}
                      >
                        {METHODS.map((m) => <option key={m}>{m}</option>)}
                      </select>
                    </td>
                    <td>
                      <input
                        className="form-control mono"
                        value={row.transactionReference}
                        onChange={(e) => updateBulkRow(idx, 'transactionReference', e.target.value)}
                        placeholder="Optional ref"
                      />
                    </td>
                    <td>
                      <input
                        className="form-control"
                        value={row.remarks}
                        onChange={(e) => updateBulkRow(idx, 'remarks', e.target.value)}
                        placeholder="Batch note"
                      />
                    </td>
                    <td>
                      <button
                        className="icon-btn"
                        style={{ width: 32, height: 32, color: '#ef4444' }}
                        onClick={() => removeBulkRow(idx)}
                        disabled={bulkRows.length === 1}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', flexWrap: 'wrap', gap: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={includeGst} onChange={(e) => setIncludeGst(e.target.checked)} />
              Apply standard GST on all rows
            </label>
            <button className="btn btn-primary" onClick={handleBulkSubmit} disabled={bulkSubmitting}>
              <Layers size={16} /> {bulkSubmitting ? 'Processing Batch...' : `Process ${bulkRows.filter((r) => r.policyNumber).length} Bulk Payment(s)`}
            </button>
          </div>

          {bulkResult && (
            <div className="card-body" style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
              <div className={`alert-box ${bulkResult.succeeded?.length ? 'alert-success' : 'alert-error'}`}>
                <CheckCircle2 size={17} /> <strong>{bulkResult.message}</strong>
              </div>
              {bulkResult.succeeded?.length > 0 && (
                <div className="table-wrap" style={{ background: 'var(--bg-surface)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Receipt #</th>
                        <th>Policy #</th>
                        <th>Policy Holder</th>
                        <th>Method</th>
                        <th className="text-right">Total Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkResult.succeeded.map((s) => (
                        <tr key={s.receiptNumber}>
                          <td>{s.row}</td>
                          <td className="mono cell-primary" style={{ color: 'var(--brand-primary)' }}>{s.receiptNumber}</td>
                          <td className="mono">{s.policyNumber}</td>
                          <td>{s.fullName}</td>
                          <td>{s.paymentMethod}</td>
                          <td className="text-right tabular cell-primary">{formatINR(s.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {bulkResult.failed?.length > 0 && (
                <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--danger-text)' }}>
                  <strong>Failed rows:</strong>
                  <ul style={{ margin: '4px 0 0' }}>
                    {bulkResult.failed.map((f) => <li key={f.row}>Row {f.row} ({f.policyNumber || 'blank'}): {f.error}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ReceiptModal payment={receiptPayment} onClose={() => setReceiptPayment(null)} />
    </div>
  );
}
