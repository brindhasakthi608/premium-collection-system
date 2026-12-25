import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Eye,
  Edit3,
  Trash2,
  Download,
  CreditCard,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate, exportToCSV, toInputDate } from '../utils/format';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

const PLAN_TYPES = ['Endowment', 'Whole Life', 'Money Back', 'Term Plan', 'Pension Plan', 'Child Plan', 'ULIP'];
const FREQUENCIES = ['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'];

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  city: 'Mumbai',
  address: '',
  nomineeName: '',
  nomineeRelation: 'Spouse',
  planName: 'Jeevan Anand (Plan 915)',
  planType: 'Endowment',
  sumAssured: 1500000,
  premiumAmount: 12000,
  paymentFrequency: 'Quarterly',
  termYears: 20,
  startDate: toInputDate(new Date()),
  assignedAgent: '',
  status: 'Active',
};

export default function PolicyHoldersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [holders, setHolders] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [planFilter, setPlanFilter] = useState('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const canCreate = user?.role === 'Admin' || user?.role === 'Agent';
  const canDelete = user?.role === 'Admin';
  const canCollect = user?.role === 'Admin' || user?.role === 'Cashier';

  const loadHolders = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (planFilter !== 'All') params.set('planType', planFilter);
      const res = await api.get(`/policy-holders?${params.toString()}`);
      setHolders(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, planFilter, showToast]);

  useEffect(() => {
    loadHolders();
  }, [loadHolders]);

  useEffect(() => {
    if (user?.role === 'Admin' || user?.role === 'Cashier') {
      api.get('/auth/agents').then((r) => setAgents(r.data || [])).catch(() => {});
    }
  }, [user]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, assignedAgent: agents[0]?._id || '' });
    setFormOpen(true);
  };

  const openEdit = (ph) => {
    setEditing(ph);
    setForm({
      fullName: ph.fullName || '',
      email: ph.email || '',
      phone: ph.phone || '',
      city: ph.city || '',
      address: ph.address || '',
      nomineeName: ph.nomineeName || '',
      nomineeRelation: ph.nomineeRelation || 'Spouse',
      planName: ph.planName || '',
      planType: ph.planType || 'Endowment',
      sumAssured: ph.sumAssured || 1000000,
      premiumAmount: ph.premiumAmount || 10000,
      paymentFrequency: ph.paymentFrequency || 'Quarterly',
      termYears: ph.termYears || 15,
      startDate: toInputDate(ph.startDate),
      assignedAgent: ph.assignedAgent?._id || ph.assignedAgent || '',
      status: ph.status || 'Active',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        sumAssured: Number(form.sumAssured),
        premiumAmount: Number(form.premiumAmount),
        termYears: Number(form.termYears),
      };
      if (editing) {
        const res = await api.put(`/policy-holders/${editing._id}`, payload);
        showToast(res.message);
      } else {
        const res = await api.post('/policy-holders', payload);
        showToast(res.message);
      }
      setFormOpen(false);
      loadHolders();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ph) => {
    if (!window.confirm(`Delete policy ${ph.policyNumber} (${ph.fullName}) and all linked installments & payments?`)) return;
    try {
      const res = await api.delete(`/policy-holders/${ph._id}`);
      showToast(res.message);
      loadHolders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openDetail = async (ph) => {
    setDetailData({ policyHolder: ph, installments: [], payments: [] });
    setDetailLoading(true);
    try {
      const res = await api.get(`/policy-holders/${ph._id}`);
      setDetailData(res.data);
    } catch (err) {
      showToast(err.message, 'error');
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExportCSV = () => {
    exportToCSV(
      'policy-holders.csv',
      ['Policy #', 'Full Name', 'Email', 'Phone', 'Plan', 'Type', 'Frequency', 'Sum Assured', 'Premium', 'Next Due', 'Status', 'Total Paid'],
      holders.map((h) => [
        h.policyNumber,
        h.fullName,
        h.email,
        h.phone,
        h.planName,
        h.planType,
        h.paymentFrequency,
        h.sumAssured,
        h.premiumAmount,
        formatDate(h.nextDueDate),
        h.status,
        h.installmentSummary?.totalPaid || 0,
      ])
    );
    showToast('Policy holders exported to CSV');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Policy Holders Directory</h2>
          <p>{holders.length} policy holder(s) • Click any record to view premium details & payment history</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={handleExportCSV}>
            <Download size={15} /> Export CSV
          </button>
          {canCreate && (
            <button className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Add Policy Holder
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Search name, policy #, email, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 160 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Grace Period">Grace Period</option>
            <option value="Overdue">Overdue</option>
            <option value="Lapsed">Lapsed</option>
          </select>
          <select className="form-control" style={{ width: 165 }} value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
            <option value="All">All Plan Types</option>
            {PLAN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : holders.length === 0 ? (
          <EmptyState icon={Users} title="No policy holders found" description="Try clearing filters or adding a new policy holder." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Policy Holder</th>
                  <th>Plan & Frequency</th>
                  <th className="text-right">Premium</th>
                  <th>Next Due</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {holders.map((ph) => {
                  const s = ph.installmentSummary || {};
                  const pct = s.totalScheduled > 0 ? Math.round((s.paidCount / s.totalScheduled) * 100) : 0;
                  return (
                    <tr key={ph._id}>
                      <td>
                        <div className="cell-primary">{ph.fullName}</div>
                        <div className="cell-secondary mono">{ph.policyNumber} • {ph.city}</div>
                      </td>
                      <td>
                        <div className="cell-primary">{ph.planName}</div>
                        <div className="cell-secondary">{ph.planType} • {ph.paymentFrequency}</div>
                      </td>
                      <td className="text-right tabular">
                        <div className="cell-primary">{formatINR(ph.premiumAmount)}</div>
                        <div className="cell-secondary">SA: {formatINR(ph.sumAssured)}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(ph.nextDueDate)}</td>
                      <td style={{ minWidth: 115 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
                          <span>{s.paidCount || 0}/{s.totalScheduled || 0} paid</span>
                          <strong>{pct}%</strong>
                        </div>
                        <div className="progress"><div className="progress-bar" style={{ width: `${pct}%` }} /></div>
                      </td>
                      <td><StatusBadge status={ph.status} /></td>
                      <td className="text-right">
                        <div className="action-group">
                          <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => openDetail(ph)} title="View details & history">
                            <Eye size={15} />
                          </button>
                          {canCollect && (
                            <button
                              className="icon-btn"
                              style={{ width: 32, height: 32 }}
                              onClick={() => navigate(`/premium-payment?policyId=${ph._id}`)}
                              title="Collect premium"
                            >
                              <CreditCard size={15} />
                            </button>
                          )}
                          {canCreate && (
                            <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => openEdit(ph)} title="Edit">
                              <Edit3 size={15} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              className="icon-btn"
                              style={{ width: 32, height: 32, color: '#ef4444' }}
                              onClick={() => handleDelete(ph)}
                              title="Delete"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.fullName}` : 'Add New Policy Holder'}
        subtitle={editing ? `Policy #${editing.policyNumber}` : 'Automatically generates an 8-installment schedule'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="policy-form" type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Policy Holder'}
            </button>
          </>
        }
      >
        <form id="policy-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input className="form-control" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input className="form-control" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone *</label>
            <input className="form-control" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">City</label>
            <input className="form-control" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div className="form-group full">
            <label className="form-label">Address</label>
            <input className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Plan Name *</label>
            <input className="form-control" required value={form.planName} onChange={(e) => setForm({ ...form, planName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Plan Type *</label>
            <select className="form-control" value={form.planType} onChange={(e) => setForm({ ...form, planType: e.target.value })}>
              {PLAN_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Sum Assured (₹) *</label>
            <input className="form-control" type="number" min="10000" required value={form.sumAssured} onChange={(e) => setForm({ ...form, sumAssured: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Premium Amount (₹) *</label>
            <input className="form-control" type="number" min="100" required value={form.premiumAmount} onChange={(e) => setForm({ ...form, premiumAmount: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Payment Frequency *</label>
            <select className="form-control" value={form.paymentFrequency} onChange={(e) => setForm({ ...form, paymentFrequency: e.target.value })}>
              {FREQUENCIES.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Term (Years)</label>
            <input className="form-control" type="number" min="1" max="50" value={form.termYears} onChange={(e) => setForm({ ...form, termYears: e.target.value })} />
          </div>
          {!editing && (
            <div className="form-group">
              <label className="form-label">Start Date</label>
              <input className="form-control" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Nominee Name</label>
            <input className="form-control" value={form.nomineeName} onChange={(e) => setForm({ ...form, nomineeName: e.target.value })} />
          </div>
          {editing && (
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option>Active</option>
                <option>Grace Period</option>
                <option>Overdue</option>
                <option>Lapsed</option>
                <option>Matured</option>
              </select>
            </div>
          )}
          {user?.role === 'Admin' && agents.length > 0 && (
            <div className="form-group">
              <label className="form-label">Assigned Agent</label>
              <select className="form-control" value={form.assignedAgent} onChange={(e) => setForm({ ...form, assignedAgent: e.target.value })}>
                {agents.map((a) => <option key={a._id} value={a._id}>{a.name} ({a.employeeId})</option>)}
              </select>
            </div>
          )}
        </form>
      </Modal>

      {/* Policy Detail & Payment History Modal */}
      <Modal
        isOpen={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData?.policyHolder?.fullName || 'Policy Details'}
        subtitle={`${detailData?.policyHolder?.policyNumber || ''} • ${detailData?.policyHolder?.planName || ''}`}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setDetailData(null)}>Close</button>
            {canCollect && detailData?.policyHolder && (
              <button
                className="btn btn-primary"
                onClick={() => navigate(`/premium-payment?policyId=${detailData.policyHolder._id}`)}
              >
                <CreditCard size={15} /> Collect Premium
              </button>
            )}
          </>
        }
      >
        {detailLoading ? (
          <LoadingSpinner label="Loading policy history..." />
        ) : detailData?.policyHolder && (
          <div>
            <div className="grid-3" style={{ marginBottom: 18 }}>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--brand-soft)', border: '1px solid var(--brand-light)' }}>
                <div className="cell-secondary">Sum Assured</div>
                <strong style={{ fontSize: 18 }} className="tabular">{formatINR(detailData.policyHolder.sumAssured)}</strong>
              </div>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--brand-soft)', border: '1px solid var(--brand-light)' }}>
                <div className="cell-secondary">Premium ({detailData.policyHolder.paymentFrequency})</div>
                <strong style={{ fontSize: 18 }} className="tabular">{formatINR(detailData.policyHolder.premiumAmount)}</strong>
              </div>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                <div className="cell-secondary">Status / Grace Period</div>
                <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <StatusBadge status={detailData.policyHolder.status} />
                  <span className="cell-secondary">{detailData.policyHolder.gracePeriodDays}d grace</span>
                </div>
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 18, fontSize: 13 }}>
              <div><strong>Email:</strong> {detailData.policyHolder.email}</div>
              <div><strong>Phone:</strong> {detailData.policyHolder.phone}</div>
              <div><strong>Address:</strong> {detailData.policyHolder.address || '—'}, {detailData.policyHolder.city}</div>
              <div><strong>Nominee:</strong> {detailData.policyHolder.nomineeName || '—'} ({detailData.policyHolder.nomineeRelation})</div>
              <div><strong>Start / Maturity:</strong> {formatDate(detailData.policyHolder.startDate)} → {formatDate(detailData.policyHolder.maturityDate)}</div>
              <div><strong>Assigned Agent:</strong> {detailData.policyHolder.assignedAgent?.name || '—'}</div>
            </div>

            <h4 style={{ margin: '16px 0 8px' }}>Payment History ({detailData.payments?.length || 0})</h4>
            <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 10 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Receipt #</th>
                    <th>Date</th>
                    <th>Method</th>
                    <th>Inst #</th>
                    <th className="text-right">Total Paid</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(detailData.payments || []).length === 0 ? (
                    <tr><td colSpan={6} className="text-center" style={{ padding: 20, color: 'var(--text-muted)' }}>No payments recorded yet.</td></tr>
                  ) : (
                    detailData.payments.map((p) => (
                      <tr key={p._id}>
                        <td className="mono cell-primary" style={{ color: 'var(--brand-primary)' }}>{p.receiptNumber}</td>
                        <td>{formatDate(p.paymentDate)}</td>
                        <td>{p.paymentMethod}</td>
                        <td>{p.installmentNumber ? `#${p.installmentNumber}` : '—'}</td>
                        <td className="text-right tabular cell-primary">{formatINR(p.amount)}</td>
                        <td><StatusBadge status={p.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
