import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Clock,
  AlertTriangle,
  Users,
  TrendingUp,
  CreditCard,
  BellRing,
  Scale,
  ArrowRight,
  Mail,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate } from '../utils/format';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function DashboardPage() {
  const { user } = useAuth();
  const { darkMode } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chartView, setChartView] = useState('monthly'); // daily | monthly
  const [sendingId, setSendingId] = useState(null);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/dashboard/stats');
      setData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load dashboard metrics', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleQuickRemind = async (inst) => {
    try {
      setSendingId(inst._id);
      const res = await api.post('/due-dates/remind', {
        installmentId: inst._id,
        channel: 'Email',
      });
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingId(null);
    }
  };

  if (loading) return <LoadingSpinner label="Loading financial dashboard..." />;
  if (!data) return null;

  const { summary, charts, recentPayments, upcomingDues } = data;
  const gridColor = darkMode ? 'rgba(148,163,184,0.14)' : 'rgba(148,163,184,0.22)';
  const textColor = darkMode ? '#cbd5e1' : '#475569';

  const trendSource = chartView === 'daily' ? charts.dailyTrend : charts.monthlyTrend;
  const trendData = {
    labels: trendSource.map((d) => d.label),
    datasets: [
      {
        label: chartView === 'daily' ? 'Daily Collection (₹)' : 'Monthly Collection (₹)',
        data: trendSource.map((d) => d.total),
        borderColor: '#059669',
        backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.22)' : 'rgba(5, 150, 105, 0.14)',
        pointBackgroundColor: '#059669',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 4,
        tension: 0.35,
        fill: true,
      },
    ],
  };

  const trendOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${formatINR(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
      y: {
        grid: { color: gridColor },
        ticks: {
          color: textColor,
          font: { size: 11 },
          callback: (val) => (val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`),
        },
      },
    },
  };

  const methodColors = ['#059669', '#10b981', '#34d399', '#0284c7', '#f59e0b', '#6366f1'];
  const methodData = {
    labels: charts.methodBreakdown.map((m) => m.method),
    datasets: [
      {
        data: charts.methodBreakdown.map((m) => m.total),
        backgroundColor: methodColors,
        borderColor: darkMode ? '#111827' : '#ffffff',
        borderWidth: 2,
      },
    ],
  };

  const statusData = {
    labels: charts.planBreakdown.map((p) => p.planType),
    datasets: [
      {
        label: 'Policies',
        data: charts.planBreakdown.map((p) => p.count),
        backgroundColor: '#059669',
        borderRadius: 6,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
      y: { grid: { color: gridColor }, ticks: { color: textColor, stepSize: 1 } },
    },
  };

  return (
    <div>
      {/* Greeting Header */}
      <div className="page-header">
        <div>
          <h2>Welcome back, {user?.name}</h2>
          <p>
            {user?.role === 'Agent'
              ? 'Showing portfolio metrics scoped to your assigned policy holders.'
              : `${user?.branch || 'Mumbai Central Branch'} • Real-time premium collection overview`}
          </p>
        </div>
        <div className="header-actions">
          {(user?.role === 'Admin' || user?.role === 'Cashier') && (
            <button className="btn btn-primary" onClick={() => navigate('/premium-payment')}>
              <CreditCard size={16} /> Collect Premium
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => navigate('/due-dates')}>
            <BellRing size={16} /> Manage Dues
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <StatCard
          label="Daily Collections (Today)"
          value={formatINR(summary.dailyCollections)}
          meta={`${summary.dailyCount} receipt(s) generated today`}
          icon={IndianRupee}
          variant="green"
          onClick={() => navigate('/payment-history')}
        />
        <StatCard
          label="Monthly Collections"
          value={formatINR(summary.monthlyCollections)}
          meta={`${summary.monthlyCount} payments • Rate ${summary.collectionRate}%`}
          icon={TrendingUp}
          variant="green"
          onClick={() => navigate('/reports')}
        />
        <StatCard
          label="Pending & Overdue Dues"
          value={formatINR(summary.pendingDuesAmount)}
          meta={`${summary.pendingDuesCount} due (${summary.gracePeriodCount} grace, ${summary.overdueCount} overdue)`}
          icon={Clock}
          variant="amber"
          onClick={() => navigate('/due-dates')}
        />
        <StatCard
          label="Active Policy Holders"
          value={`${summary.activePolicies} / ${summary.totalPolicies}`}
          meta={
            user?.role === 'Agent'
              ? 'Assigned to your agency'
              : `${summary.discrepancyCount} open recon discrepancy`
          }
          icon={user?.role === 'Agent' ? Users : summary.discrepancyCount > 0 ? AlertTriangle : Scale}
          variant={summary.discrepancyCount > 0 && user?.role !== 'Agent' ? 'red' : 'blue'}
          onClick={() => navigate(user?.role === 'Agent' ? '/policy-holders' : '/reconciliation')}
        />
      </div>

      {/* Main Charts Row */}
      <div className="grid-chart-main">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Collection Trend</h3>
              <p className="card-subtitle">
                {chartView === 'daily' ? 'Last 14 days daily inflow' : 'Last 6 months cumulative inflow'}
              </p>
            </div>
            <div className="tabs" style={{ marginBottom: 0 }}>
              <button
                className={`tab-btn ${chartView === 'monthly' ? 'active' : ''}`}
                onClick={() => setChartView('monthly')}
              >
                Monthly
              </button>
              <button
                className={`tab-btn ${chartView === 'daily' ? 'active' : ''}`}
                onClick={() => setChartView('daily')}
              >
                14 Days
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <Line data={trendData} options={trendOptions} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">By Payment Method</h3>
              <p className="card-subtitle">Total: {formatINR(summary.totalCollections)}</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container" style={{ height: 245 }}>
              <Doughnut
                data={methodData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '62%',
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { color: textColor, boxWidth: 12, font: { size: 11 } },
                    },
                    tooltip: {
                      callbacks: {
                        label: (ctx) => ` ${ctx.label}: ${formatINR(ctx.parsed)}`,
                      },
                    },
                  },
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Plan Breakdown + Upcoming Dues */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Policies by Insurance Plan Type</h3>
              <p className="card-subtitle">Portfolio distribution across plans</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container" style={{ height: 240 }}>
              <Bar data={statusData} options={barOptions} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Attention Needed: Upcoming & Overdue</h3>
              <p className="card-subtitle">Send quick simulated reminders or collect payment</p>
            </div>
            <button className="btn btn-soft btn-sm" onClick={() => navigate('/due-dates')}>
              View All <ArrowRight size={14} />
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Policy Holder</th>
                  <th>Due Date</th>
                  <th className="text-right">Amount</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {upcomingDues.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center" style={{ padding: 28, color: 'var(--text-muted)' }}>
                      All dues are clear!
                    </td>
                  </tr>
                ) : (
                  upcomingDues.map((d) => (
                    <tr key={d._id}>
                      <td>
                        <div className="cell-primary">{d.policyHolder?.fullName}</div>
                        <div className="cell-secondary mono">{d.policyNumber}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(d.dueDate)}</td>
                      <td className="text-right tabular cell-primary">
                        {formatINR(d.amountDue + (d.lateFee || 0))}
                      </td>
                      <td><StatusBadge status={d.status} /></td>
                      <td className="text-right">
                        <button
                          className="btn btn-secondary btn-sm"
                          disabled={sendingId === d._id}
                          onClick={() => handleQuickRemind(d)}
                          title="Send simulated email reminder"
                        >
                          <Mail size={13} /> {sendingId === d._id ? '...' : 'Remind'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Payments Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recent Premium Payments</h3>
            <p className="card-subtitle">Latest receipts issued across payment channels</p>
          </div>
          <button className="btn btn-soft btn-sm" onClick={() => navigate('/payment-history')}>
            Full Ledger <ArrowRight size={14} />
          </button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Policy Holder</th>
                <th>Date</th>
                <th>Method</th>
                <th>Reconciliation</th>
                <th className="text-right">Total Paid</th>
              </tr>
            </thead>
            <tbody>
              {recentPayments.map((p) => (
                <tr key={p._id}>
                  <td className="mono cell-primary" style={{ color: 'var(--brand-primary)' }}>
                    {p.receiptNumber}
                  </td>
                  <td>
                    <div className="cell-primary">{p.policyHolder?.fullName}</div>
                    <div className="cell-secondary mono">{p.policyNumber}</div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(p.paymentDate)}</td>
                  <td><span className="badge badge-neutral">{p.paymentMethod}</span></td>
                  <td><StatusBadge status={p.reconciliationStatus} /></td>
                  <td className="text-right tabular cell-primary">{formatINR(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
