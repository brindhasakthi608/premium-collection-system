import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CreditCard, CalendarRange } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function InstallmentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [view, setView] = useState('progress'); // progress | schedule
  const [installments, setInstallments] = useState([]);
  const [progressList, setProgressList] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [freqFilter, setFreqFilter] = useState('All');

  const canCollect = user?.role === 'Admin' || user?.role === 'Cashier';

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (freqFilter !== 'All') params.set('frequency', freqFilter);
      const res = await api.get(`/installments?${params.toString()}`);
      setInstallments(res.data || []);
      setProgressList(res.policyProgress || []);
      setCounts(res.counts || {});
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, freqFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Installment Tracking</h2>
          <p>Monitor paid vs remaining installments across every policy schedule</p>
        </div>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab-btn ${view === 'progress' ? 'active' : ''}`} onClick={() => setView('progress')}>
            Policy Progress
          </button>
          <button className={`tab-btn ${view === 'schedule' ? 'active' : ''}`} onClick={() => setView('schedule')}>
            All Installments ({counts.total || 0})
          </button>
        </div>
      </div>

      {/* Status Summary Pills */}
      <div className="grid-3" style={{ marginBottom: 18 }}>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Paid Installments</div>
            <div className="kpi-value" style={{ color: 'var(--brand-primary)' }}>{counts.paid || 0}</div>
          </div>
          <span className="badge badge-success">Completed</span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Due Soon / Grace Period</div>
            <div className="kpi-value">{(counts.dueSoon || 0) + (counts.gracePeriod || 0)}</div>
          </div>
          <span className="badge badge-warning">{counts.gracePeriod || 0} in Grace</span>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Overdue Installments</div>
            <div className="kpi-value" style={{ color: '#dc2626' }}>{counts.overdue || 0}</div>
          </div>
          <span className="badge badge-danger">Action Needed</span>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="input-with-icon search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Search policy #, holder, plan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {view === 'schedule' && (
            <select className="form-control" style={{ width: 160 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Due Soon">Due Soon</option>
              <option value="Grace Period">Grace Period</option>
              <option value="Overdue">Overdue</option>
            </select>
          )}
          <select className="form-control" style={{ width: 155 }} value={freqFilter} onChange={(e) => setFreqFilter(e.target.value)}>
            <option value="All">All Frequencies</option>
            <option value="Monthly">Monthly</option>
            <option value="Quarterly">Quarterly</option>
            <option value="Half-Yearly">Half-Yearly</option>
            <option value="Yearly">Yearly</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : view === 'progress' ? (
          progressList.length === 0 ? (
            <EmptyState icon={CalendarRange} title="No policies match your search" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Policy Holder</th>
                    <th>Plan & Mode</th>
                    <th className="text-right">Premium</th>
                    <th>Paid / Total</th>
                    <th style={{ minWidth: 160 }}>Completion</th>
                    <th>Next Due</th>
                    <th>Status</th>
                    {canCollect && <th className="text-right">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {progressList.map((row) => (
                    <tr key={row.policyHolderId}>
                      <td>
                        <div className="cell-primary">{row.fullName}</div>
                        <div className="cell-secondary mono">{row.policyNumber}</div>
                      </td>
                      <td>
                        <div className="cell-primary">{row.planName}</div>
                        <div className="cell-secondary">{row.paymentFrequency}</div>
                      </td>
                      <td className="text-right tabular cell-primary">{formatINR(row.premiumAmount)}</td>
                      <td className="tabular">
                        <strong>{row.paid}</strong> / {row.total}
                        {(row.gracePeriod > 0 || row.overdue > 0) && (
                          <div className="cell-secondary" style={{ color: '#dc2626' }}>
                            {row.overdue > 0 ? `${row.overdue} overdue` : `${row.gracePeriod} grace`}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
                          <span>{row.progressPct}% paid</span>
                          <span>{row.total - row.paid} left</span>
                        </div>
                        <div className="progress"><div className="progress-bar" style={{ width: `${row.progressPct}%` }} /></div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(row.nextDueDate)}</td>
                      <td><StatusBadge status={row.status} /></td>
                      {canCollect && (
                        <td className="text-right">
                          <button
                            className="btn btn-soft btn-sm"
                            onClick={() => navigate(`/premium-payment?policyId=${row.policyHolderId}`)}
                          >
                            <CreditCard size={13} /> Pay
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : installments.length === 0 ? (
          <EmptyState icon={CalendarRange} title="No installments found" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Policy Holder</th>
                  <th>Inst #</th>
                  <th>Due Date</th>
                  <th>Grace End</th>
                  <th className="text-right">Amount</th>
                  <th>Status</th>
                  <th>Paid Date / Receipt</th>
                </tr>
              </thead>
              <tbody>
                {installments.map((inst) => (
                  <tr key={inst._id}>
                    <td>
                      <div className="cell-primary">{inst.policyHolder?.fullName}</div>
                      <div className="cell-secondary mono">{inst.policyNumber}</div>
                    </td>
                    <td className="tabular"><strong>#{inst.installmentNumber}</strong> of {inst.totalScheduled}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(inst.dueDate)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(inst.graceEndDate)}</td>
                    <td className="text-right tabular">
                      <div className="cell-primary">{formatINR(inst.amountDue + (inst.lateFee || 0))}</div>
                      {inst.lateFee > 0 && <div className="cell-secondary" style={{ color: '#dc2626' }}>+{formatINR(inst.lateFee)} late fee</div>}
                    </td>
                    <td><StatusBadge status={inst.status} /></td>
                    <td>
                      {inst.paidDate ? (
                        <div>
                          <div>{formatDate(inst.paidDate)}</div>
                          {inst.payment?.receiptNumber && <div className="cell-secondary mono">{inst.payment.receiptNumber}</div>}
                        </div>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
