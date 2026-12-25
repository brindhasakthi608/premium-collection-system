import React from 'react';

export default function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="spinner-wrap">
      <div className="spinner" />
      <span style={{ fontSize: 13, fontWeight: 500 }}>{label}</span>
    </div>
  );
}
