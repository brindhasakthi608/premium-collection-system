import React, { useState, useEffect, useCallback } from 'react';
import { Download, FileText, IndianRupee, Clock, Scale } from 'lucide-react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatINRPlain, formatDate, exportToCSV, exportTablePDF } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import RoleNotice from '../components/RoleNotice';

export default function ReportsPage() {
  const { user } = useAuth();
  const { darkMode } = useTheme();
  const { showToast } = useToast();

  const [tab, setTab] = useState('collection'); // collection | due | reconciliation
  const [loadedTab, setLoadedTab] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  const canRecon = user?.role === 'Admin' || user?.role === 'Cashier';

  const switchTab = (nextTab) => {
    if (nextTab === tab) return;
    setReportData(null);
    setLoadedTab(null);
    setLoading(true);
    setTab(nextTab);
  };

  const loadReport = useCallback(async () => {
    if (tab === 'reconciliation' && !canRecon) {
      setReportData(null);
      setLoadedTab(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      let url = `/reports/${tab}`;
      if (tab === 'collection') {
        const params = new URLSearchParams();
        if (startDate) params.set('startDate', startDate);
        if (endDate) params.set('endDate', endDate);
        if (params.toString()) url += `?${params.toString()}`;
      }
      const res = await api.get(url);
      setReportData(res.data);
      setLoadedTab(tab);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, startDate, endDate, canRecon, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const textColor = darkMode ? '#cbd5e1' : '#475569';
  const gridColor = darkMode ? 'rgba(148,163,184,0.14)' : 'rgba(148,163,184,0.22)';

  const handleExportCSV = () => {
    if (!reportData) return;
    if (tab === 'collection') {
      exportToCSV(
        'collection-report.csv',
        ['Receipt #', 'Policy #', 'Policy Holder', 'Date', 'Method', 'Base', 'GST', 'Late Fee', 'Total'],
        reportData.transactions.map((t) => [
          t.receiptNumber,
          t.policyNumber,
          t.policyHolder?.fullName || '',
          formatDate(t.paymentDate),
          t.paymentMethod,
          t.baseAmount,
          t.gstAmount,
          t.lateFee,
          t.amount,
        ])
      );
    } else if (tab === 'due') {
      exportToCSV(
        'due-aging-report.csv',
        ['Policy #', 'Policy Holder', 'Plan', 'Due Date', 'Grace End', 'Days Past Due', 'Amount Due', 'Late Fee', 'Total Payable', 'Status'],
        reportData.items.map((i) => [
          i.policyNumber,
          i.fullName,
          i.planName,
          formatDate(i.dueDate),
          formatDate(i.graceEndDate),
          i.daysPastDue,
          i.amountDue,
          i.lateFee,
          i.totalPayable,
          i.status,
        ])
      );
    } else {
      exportToCSV(
        'reconciliation-audit-report.csv',
        ['Batch', 'Statement Date', 'Receipt #', 'Policy #', 'Bank Ref', 'System', 'Bank', 'Difference', 'Type', 'Status'],
        reportData.records.map((r) => [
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
        ])
      );
    }
    showToast(`${tab.charAt(0).toUpperCase() + tab.slice(1)} report exported to CSV`);
  };

  const handleExportPDF = () => {
    if (!reportData) return;
    if (tab === 'collection') {
      exportTablePDF({
        title: 'Premium Collection Report',
        subtitle: startDate || endDate ? `Period: ${startDate || 'Start'} to ${endDate || 'Today'}` : 'All recorded completed payments',
        filename: 'collection-report.pdf',
        summaryItems: [
          { label: 'Total Collected', value: formatINRPlain(reportData.summary.totalAmount) },
          { label: 'Payments', value: reportData.summary.count },
          { label: 'GST', value: formatINRPlain(reportData.summary.gstAmount) },
        ],
        headers: ['Receipt #', 'Policy Holder', 'Date', 'Method', 'Base', 'GST', 'Total'],
        rows: reportData.transactions.map((t) => [
          t.receiptNumber,
          `${t.policyHolder?.fullName || ''} (${t.policyNumber})`,
          formatDate(t.paymentDate),
          t.paymentMethod,
          formatINRPlain(t.baseAmount),
          formatINRPlain(t.gstAmount),
          formatINRPlain(t.amount),
        ]),
      });
    } else if (tab === 'due') {
      exportTablePDF({
        title: 'Pending & Overdue Aging Report',
        subtitle: `Policies with pending dues: ${reportData.summary.policiesWithDues}`,
        filename: 'due-aging-report.pdf',
        summaryItems: [
          { label: 'Base Dues', value: formatINRPlain(reportData.summary.totalDueAmount) },
          { label: 'Late Fees', value: formatINRPlain(reportData.summary.totalLateFees) },
          { label: 'Grand Total', value: formatINRPlain(reportData.summary.grandTotalPayable) },
        ],
        headers: ['Policy #', 'Holder', 'Due Date', 'Past Due', 'Amount Due', 'Late Fee', 'Status'],
        rows: reportData.items.map((i) => [
          i.policyNumber,
          i.fullName,
          formatDate(i.dueDate),
          `${i.daysPastDue}d`,
          formatINRPlain(i.amountDue),
          formatINRPlain(i.lateFee),
          i.status,
        ]),
      });
    } else {
      exportTablePDF({
        title: 'Reconciliation Summary Report',
        subtitle: `Match Rate: ${reportData.summary.matchRate}%`,
        filename: 'reconciliation-summary.pdf',
        summaryItems: [
          { label: 'System', value: formatINRPlain(reportData.summary.systemTotal) },
          { label: 'Bank', value: formatINRPlain(reportData.summary.bankTotal) },
          { label: 'Net Diff', value: formatINRPlain(reportData.summary.netDifference) },
        ],
        headers: ['Batch', 'Receipt #', 'System', 'Bank', 'Diff', 'Type', 'Status'],
        rows: reportData.records.map((r) => [
          r.batchCode,
          r.receiptNumber || 'MISSING',
          formatINRPlain(r.systemAmount),
          formatINRPlain(r.bankAmount),
          formatINRPlain(r.difference),
          r.discrepancyType,
          r.status,
        ]),
      });
    }
    showToast('PDF report downloaded');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Financial & Operational Reports</h2>
          <p>Export executive Collection, Due Aging, and Reconciliation reports to CSV or PDF</p>
        </div>
        {reportData && (
          <div className="header-actions">
            <button className="btn btn-secondary" onClick={handleExportCSV}><Download size={15} /> Export CSV</button>
            <button className="btn btn-primary" onClick={handleExportPDF}><FileText size={15} /> Export PDF</button>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab-btn ${tab === 'collection' ? 'active' : ''}`} onClick={() => switchTab('collection')}>
            <IndianRupee size={15} /> Collection Report
          </button>
          <button className={`tab-btn ${tab === 'due' ? 'active' : ''}`} onClick={() => switchTab('due')}>
            <Clock size={15} /> Due / Aging Report
          </button>
          <button className={`tab-btn ${tab === 'reconciliation' ? 'active' : ''}`} onClick={() => switchTab('reconciliation')}>
            <Scale size={15} /> Reconciliation Report
          </button>
        </div>

        {tab === 'collection' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="date" className="form-control" style={{ width: 150 }} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <span className="cell-secondary">to</span>
            <input type="date" className="form-control" style={{ width: 150 }} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        )}
      </div>

      {tab === 'reconciliation' && !canRecon ? (
        <RoleNotice currentRole={user?.role} requiredRoles="Admin or Cashier" feature="the Reconciliation Audit Report" />
      ) : loading || loadedTab !== tab ? (
        <LoadingSpinner label="Generating report..." />
      ) : !reportData ? null : tab === 'collection' ? (
        <>
          <div className="grid-3" style={{ marginBottom: 18 }}>
            <div className="kpi-card"><div><div className="kpi-label">Total Collections</div><div className="kpi-value" style={{ color: 'var(--brand-primary)' }}>{formatINR(reportData.summary.totalAmount)}</div><div className="kpi-meta">{reportData.summary.count} completed payments</div></div></div>
            <div className="kpi-card"><div><div className="kpi-label">Base Renewal Premiums</div><div className="kpi-value">{formatINR(reportData.summary.baseAmount)}</div><div className="kpi-meta">Excluding taxes & fees</div></div></div>
            <div className="kpi-card"><div><div className="kpi-label">GST & Late Fees</div><div className="kpi-value">{formatINR(reportData.summary.gstAmount + reportData.summary.lateFee)}</div><div className="kpi-meta">GST {formatINR(reportData.summary.gstAmount)} • Late {formatINR(reportData.summary.lateFee)}</div></div></div>
          </div>

          <div className="grid-2" style={{ marginBottom: 18 }}>
            <div className="card">
              <div className="card-header"><h3 className="card-title">Monthly Collection Totals</h3></div>
              <div className="card-body">
                <div className="chart-container" style={{ height: 230 }}>
                  <Bar
                    data={{
                      labels: reportData.byMonth.map((m) => m.month),
                      datasets: [{ label: 'Collected (₹)', data: reportData.byMonth.map((m) => m.totalAmount), backgroundColor: '#059669', borderRadius: 6 }],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: { x: { grid: { display: false }, ticks: { color: textColor } }, y: { grid: { color: gridColor }, ticks: { color: textColor } } },
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h3 className="card-title">Agent Performance</h3></div>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Agent</th><th className="text-right">Payments</th><th className="text-right">Total Collected</th></tr></thead>
                  <tbody>
                    {reportData.byAgent.map((a, idx) => (
                      <tr key={idx}>
                        <td><div className="cell-primary">{a.agentName}</div><div className="cell-secondary mono">{a.employeeId}</div></td>
                        <td className="text-right tabular">{a.count}</td>
                        <td className="text-right tabular cell-primary">{formatINR(a.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title">Method Breakdown</h3></div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Payment Method</th><th className="text-right">Transactions</th><th className="text-right">Base Amount</th><th className="text-right">GST</th><th className="text-right">Total</th></tr></thead>
                <tbody>
                  {reportData.byMethod.map((m) => (
                    <tr key={m.method}>
                      <td className="cell-primary">{m.method}</td>
                      <td className="text-right tabular">{m.count}</td>
                      <td className="text-right tabular">{formatINR(m.baseAmount)}</td>
                      <td className="text-right tabular">{formatINR(m.gstAmount)}</td>
                      <td className="text-right tabular cell-primary">{formatINR(m.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : tab === 'due' ? (
        <>
          <div className="grid-3" style={{ marginBottom: 18 }}>
            <div className="kpi-card"><div><div className="kpi-label">Policies With Dues</div><div className="kpi-value">{reportData.summary.policiesWithDues}</div><div className="kpi-meta">{reportData.summary.graceCount} grace • {reportData.summary.overdueCount} overdue</div></div></div>
            <div className="kpi-card"><div><div className="kpi-label">Base Amount Due</div><div className="kpi-value">{formatINR(reportData.summary.totalDueAmount)}</div><div className="kpi-meta">Unpaid installments</div></div></div>
            <div className="kpi-card"><div><div className="kpi-label">Grand Receivable (w/ Late Fee)</div><div className="kpi-value" style={{ color: '#d97706' }}>{formatINR(reportData.summary.grandTotalPayable)}</div><div className="kpi-meta">Includes {formatINR(reportData.summary.totalLateFees)} late fees</div></div></div>
          </div>

          <div className="card" style={{ marginBottom: 18 }}>
            <div className="card-header"><h3 className="card-title">Due Aging Buckets</h3></div>
            <div className="card-body">
              <div className="chart-container" style={{ height: 220 }}>
                <Bar
                  data={{
                    labels: reportData.agingBuckets.map((b) => b.label),
                    datasets: [{ label: 'Receivable (₹)', data: reportData.agingBuckets.map((b) => b.amount), backgroundColor: ['#059669', '#10b981', '#f59e0b', '#f97316', '#ef4444'], borderRadius: 6 }],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { x: { grid: { display: false }, ticks: { color: textColor } }, y: { grid: { color: gridColor }, ticks: { color: textColor } } },
                  }}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title">Pending Dues Detail</h3></div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Policy Holder</th><th>Plan</th><th>Due Date</th><th>Days Past Due</th><th className="text-right">Payable</th><th>Status</th></tr></thead>
                <tbody>
                  {reportData.items.map((i) => (
                    <tr key={i.policyNumber}>
                      <td><div className="cell-primary">{i.fullName}</div><div className="cell-secondary mono">{i.policyNumber}</div></td>
                      <td>{i.planName}</td>
                      <td>{formatDate(i.dueDate)}</td>
                      <td className="tabular">{i.daysPastDue > 0 ? `${i.daysPastDue} days` : 'Future'}</td>
                      <td className="text-right tabular cell-primary">{formatINR(i.totalPayable)}</td>
                      <td><StatusBadge status={i.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid-3" style={{ marginBottom: 18 }}>
            <div className="kpi-card"><div><div className="kpi-label">Match / Resolution Rate</div><div className="kpi-value" style={{ color: 'var(--brand-primary)' }}>{reportData.summary.matchRate}%</div><div className="kpi-meta">{reportData.summary.matched} matched • {reportData.summary.resolved} resolved</div></div></div>
            <div className="kpi-card"><div><div className="kpi-label">System vs Bank Total</div><div className="kpi-value">{formatINR(reportData.summary.systemTotal)}</div><div className="kpi-meta">Bank settled: {formatINR(reportData.summary.bankTotal)}</div></div></div>
            <div className="kpi-card"><div><div className="kpi-label">Net Variance</div><div className="kpi-value" style={{ color: reportData.summary.netDifference === 0 ? 'var(--brand-primary)' : '#dc2626' }}>{formatINR(reportData.summary.netDifference)}</div><div className="kpi-meta">{reportData.summary.discrepancy} open discrepancies</div></div></div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header"><h3 className="card-title">Entries by Discrepancy Type</h3></div>
              <div className="card-body">
                <div className="chart-container" style={{ height: 230 }}>
                  <Doughnut
                    data={{
                      labels: reportData.byType.map((t) => t.type),
                      datasets: [{ data: reportData.byType.map((t) => t.count), backgroundColor: ['#059669', '#ef4444', '#f59e0b', '#0284c7', '#8b5cf6'] }],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: 'bottom', labels: { color: textColor } } },
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h3 className="card-title">Audit Records ({reportData.records.length})</h3></div>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Batch</th><th>Receipt</th><th className="text-right">Diff</th><th>Status</th></tr></thead>
                  <tbody>
                    {reportData.records.map((r) => (
                      <tr key={r._id}>
                        <td className="mono">{r.batchCode}</td>
                        <td className="mono">{r.receiptNumber || 'MISSING'}</td>
                        <td className="text-right tabular" style={{ color: r.difference === 0 ? 'var(--brand-primary)' : '#dc2626', fontWeight: 700 }}>{formatINR(r.difference)}</td>
                        <td><StatusBadge status={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
