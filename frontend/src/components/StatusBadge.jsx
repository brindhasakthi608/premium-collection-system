import React from 'react';

const STATUS_MAP = {
  Active: 'badge-success',
  Paid: 'badge-success',
  Completed: 'badge-success',
  Matched: 'badge-success',
  Resolved: 'badge-info',
  Read: 'badge-neutral',
  'Sent (Simulated)': 'badge-success',
  'Delivered (Simulated)': 'badge-success',
  'Grace Period': 'badge-warning',
  'Due Soon': 'badge-warning',
  Pending: 'badge-info',
  Overdue: 'badge-danger',
  Lapsed: 'badge-danger',
  Discrepancy: 'badge-danger',
  Voided: 'badge-danger',
  Refunded: 'badge-purple',
  Matured: 'badge-purple',
  Waived: 'badge-neutral',
};

export default function StatusBadge({ status }) {
  const cls = STATUS_MAP[status] || 'badge-neutral';
  return <span className={`badge ${cls}`}>{status || '—'}</span>;
}
