import React from 'react';

export default function StatCard({ label, value, meta, icon: Icon, variant = 'green', onClick }) {
  return (
    <div
      className="kpi-card"
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      <div style={{ minWidth: 0 }}>
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {meta && <div className="kpi-meta">{meta}</div>}
      </div>
      {Icon && (
        <div className={`kpi-icon ${variant}`}>
          <Icon size={21} />
        </div>
      )}
    </div>
  );
}
