import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Mail,
  MessageSquare,
  Send,
  CreditCard,
  Download,
  BellRing,
  Clock,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate, exportToCSV } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function DueDatesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [bucket, setBucket] = useState('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  const [reminderTarget, setReminderTarget] = useState(null);
  const [channel, setChannel] = useState('Email');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);

  const canCollect = user?.role === 'Admin' || user?.role === 'Cashier';

  const loadDues = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ bucket });
      if (search.trim()) params.set('search', search.trim());
      const res = await api.get(`/due-dates?${params.toString()}`);
      setItems(res.data || []);
      setSummary(res.summary || {});
      setSelectedIds([]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [bucket, search, showToast]);

  useEffect(() => {
    loadDues();
  }, [loadDues]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === items.length) setSelectedIds([]);
    else setSelectedIds(items.map((i) => i.installmentId));
  };

  const openReminderModal = (item) => {
    setReminderTarget(item);
    setChannel('Email');
    setCustomMessage(
      `Dear ${item.fullName}, this is a reminder that your ${item.paymentFrequency.toLowerCase()} premium of ${formatINR(item.totalPayable)} for ${item.planName} (Policy #${item.policyNumber}) is due on ${formatDate(item.dueDate)}. Grace period ends ${formatDate(item.graceEndDate)}. Please complete payment to retain full policy coverage.`
    );
  };

  const handleSendSingle = async () => {
    if (!reminderTarget) return;
    setSending(true);
    try {
      const res = await api.post('/due-dates/remind', {
        installmentId: reminderTarget.installmentId,
        channel,
        customMessage,
      });
      showToast(res.message);
      setReminderTarget(null);
      loadDues();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleBulkRemind = async (bulkChannel = 'Email') => {
    if (selectedIds.length === 0) return;
    setSending(true);
    try {
      const res = await api.post('/due-dates/remind-bulk', {
        installmentIds: selectedIds,
        channel: bulkChannel,
      });
      showToast(res.message);
      loadDues();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleExport = () => {
    exportToCSV(
      'due-dates-report.csv',
      ['Policy #', 'Holder', 'Email', 'Phone', 'Due Date', 'Grace End', 'Grace Days', 'Amount Due', 'Late Fee', 'Total Payable', 'Status', 'Reminders Sent'],
      items.map((i) => [
        i.policyNumber,
        i.fullName,
        i.email,
        i.phone,
        formatDate(i.dueDate),
        formatDate(i.graceEndDate),
        i.gracePeriodDays,
        i.amountDue,
        i.lateFee,
        i.totalPayable,
        i.status,
        i.reminderCount,
      ])
    );
    showToast('Due dates exported to CSV');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Due Dates & Grace Period Manager</h2>
          <p>Track upcoming renewals, grace-period countdowns, late fees & dispatch simulated reminders</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={handleExport}>
            <Download size={15} /> Export CSV
          </button>
          {selectedIds.length > 0 && (
            <>
              <button className="btn btn-soft" disabled={sending} onClick={() => handleBulkRemind('SMS')}>
                <MessageSquare size={15} /> Bulk SMS ({selectedIds.length})
              </button>
              <button className="btn btn-primary" disabled={sending} onClick={() => handleBulkRemind('Email')}>
                <Send size={15} /> Bulk Email ({selectedIds.length})
              </button>
            </>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="tabs">
        <button className={`tab-btn ${bucket === 'all' ? 'active' : ''}`} onClick={() => setBucket('all')}>
          All Dues ({summary.totalDue || 0})
        </button>
        <button className={`tab-btn ${bucket === 'week' ? 'active' : ''}`} onClick={() => setBucket('week')}>
          Due This Week ({summary.dueThisWeek || 0})
        </button>
        <button className={`tab-btn ${bucket === 'grace' ? 'active' : ''}`} onClick={() => setBucket('grace')}>
          Grace Period ({summary.gracePeriod || 0})
        </button>
        <button className={`tab-btn ${bucket === 'overdue' ? 'active' : ''}`} onClick={() => setBucket('overdue')}>
          Overdue ({summary.overdue || 0})
        </button>
        <button className={`tab-btn ${bucket === 'upcoming' ? 'active' : ''}`} onClick={() => setBucket('upcoming')}>
          Upcoming ({summary.upcoming || 0})
        </button>
      </div>

      <div className="card">
        <div className="summary-strip">
          <span>Policies with Pending Dues: <strong>{summary.totalDue || 0}</strong></span>
          <span>Total Receivable (incl. Late Fees): <strong>{formatINR(summary.totalAmountDue || 0)}</strong></span>
          <span>Grace Policy: <strong>15d Monthly / 30d Q-H-Y</strong></span>
        </div>
        <div className="toolbar">
          <div className="input-with-icon search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Search policy holder, policy #, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : items.length === 0 ? (
          <EmptyState icon={BellRing} title="No policies in this bucket" description="Switch tabs or clear your search filter." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>
                    <input
                      type="checkbox"
                      checked={items.length > 0 && selectedIds.length === items.length}
                      onChange={toggleAll}
                      aria-label="Select all"
                    />
                  </th>
                  <th>Policy Holder</th>
                  <th>Due Date</th>
                  <th>Grace Period</th>
                  <th className="text-right">Payable</th>
                  <th>Status</th>
                  <th>Reminders</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.installmentId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.installmentId)}
                        onChange={() => toggleSelect(item.installmentId)}
                        aria-label={`Select ${item.fullName}`}
                      />
                    </td>
                    <td>
                      <div className="cell-primary">{item.fullName}</div>
                      <div className="cell-secondary mono">{item.policyNumber} • {item.email}</div>
                    </td>
                    <td>
                      <div className="cell-primary" style={{ whiteSpace: 'nowrap' }}>{formatDate(item.dueDate)}</div>
                      <div className="cell-secondary">
                        {item.daysUntilDue > 0
                          ? `In ${item.daysUntilDue} day(s)`
                          : item.daysUntilDue === 0
                          ? 'Due Today'
                          : `${Math.abs(item.daysUntilDue)} day(s) past due`}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}>
                        <Clock size={13} color="var(--text-muted)" />
                        <span>Ends {formatDate(item.graceEndDate)}</span>
                      </div>
                      <div className="cell-secondary">
                        {item.daysUntilGraceEnd >= 0
                          ? `${item.daysUntilGraceEnd}d remaining (${item.gracePeriodDays}d policy)`
                          : `Expired ${Math.abs(item.daysUntilGraceEnd)}d ago`}
                      </div>
                    </td>
                    <td className="text-right tabular">
                      <div className="cell-primary">{formatINR(item.totalPayable)}</div>
                      {item.lateFee > 0 && <div className="cell-secondary" style={{ color: '#dc2626' }}>+{formatINR(item.lateFee)} late fee</div>}
                    </td>
                    <td><StatusBadge status={item.status} /></td>
                    <td>
                      <span className="badge badge-neutral">{item.reminderCount} sent</span>
                      {item.lastReminderAt && <div className="cell-secondary" style={{ marginTop: 2 }}>{formatDate(item.lastReminderAt)}</div>}
                    </td>
                    <td className="text-right">
                      <div className="action-group">
                        <button className="btn btn-secondary btn-sm" onClick={() => openReminderModal(item)}>
                          <Mail size={13} /> Remind
                        </button>
                        {canCollect && (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => navigate(`/premium-payment?policyId=${item.policyHolderId}`)}
                          >
                            <CreditCard size={13} /> Pay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Simulated Reminder Preview Modal */}
      <Modal
        isOpen={Boolean(reminderTarget)}
        onClose={() => setReminderTarget(null)}
        title="Send Simulated Payment Reminder"
        subtitle={reminderTarget ? `To: ${reminderTarget.fullName} (${reminderTarget.policyNumber})` : ''}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setReminderTarget(null)}>Cancel</button>
            <button className="btn btn-primary" disabled={sending} onClick={handleSendSingle}>
              <Send size={15} /> {sending ? 'Dispatching...' : `Send ${channel} Reminder`}
            </button>
          </>
        }
      >
        {reminderTarget && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Channel</label>
              <div className="tabs" style={{ marginBottom: 0 }}>
                <button type="button" className={`tab-btn ${channel === 'Email' ? 'active' : ''}`} onClick={() => setChannel('Email')}>
                  <Mail size={14} /> Email Notification
                </button>
                <button type="button" className={`tab-btn ${channel === 'SMS' ? 'active' : ''}`} onClick={() => setChannel('SMS')}>
                  <MessageSquare size={14} /> SMS Alert
                </button>
              </div>
            </div>

            <div className="email-preview">
              <div className="cell-secondary" style={{ marginBottom: 4 }}>
                <strong>Recipient:</strong> {channel === 'SMS' ? reminderTarget.phone : reminderTarget.email}
              </div>
              <div className="cell-secondary" style={{ marginBottom: 8 }}>
                <strong>Subject:</strong> {reminderTarget.status === 'Overdue' ? 'Urgent: Overdue Premium Notice' : 'Premium Payment Reminder'} — {reminderTarget.policyNumber}
              </div>
              <textarea
                className="form-control"
                rows={4}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
              />
            </div>

            <div className="cell-secondary">
              Note: Email & SMS dispatch is simulated and logged in MongoDB — view all sent messages anytime via the bell icon in the top navbar.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
