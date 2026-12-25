import React from 'react';
import { Printer, Download, ShieldCheck, CheckCircle2 } from 'lucide-react';
import Modal from './Modal';
import { formatINR, formatDateTime, exportReceiptPDF } from '../utils/format';

export default function ReceiptModal({ payment, onClose }) {
  if (!payment) return null;
  const ph = payment.policyHolder || {};

  const handlePrint = () => {
    window.print();
  };

  const handlePDF = () => {
    exportReceiptPDF(payment);
  };

  return (
    <Modal
      isOpen={Boolean(payment)}
      onClose={onClose}
      title={`Receipt ${payment.receiptNumber}`}
      subtitle="Official computer-generated premium payment receipt"
      size="lg"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-soft" onClick={handlePDF}>
            <Download size={15} /> Download PDF
          </button>
          <button className="btn btn-primary" onClick={handlePrint}>
            <Printer size={15} /> Print Receipt
          </button>
        </>
      }
    >
      <div className="printable-area">
        <div className="receipt-sheet">
          <div className="receipt-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: '#059669',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={28} />
              </div>
              <div className="receipt-brand">
                <h2>ShieldLife Insurance Corp.</h2>
                <p>Premium Collection System • Task ID: WD-LIC-003</p>
                <p>{ph.branch || 'Mumbai Central Branch (042)'}</p>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Official Receipt No.
              </div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 800, color: '#059669' }}>
                {payment.receiptNumber}
              </div>
              <div style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 700, color: '#065f46', background: '#d1fae5', padding: '2px 9px', borderRadius: 999 }}>
                <CheckCircle2 size={12} /> {payment.status}
              </div>
            </div>
          </div>

          <div className="receipt-grid">
            <div className="receipt-field">
              <span>Policy Holder</span>
              <strong>{ph.fullName || 'N/A'}</strong>
            </div>
            <div className="receipt-field">
              <span>Policy Number</span>
              <strong className="mono">{payment.policyNumber || ph.policyNumber || 'N/A'}</strong>
            </div>
            <div className="receipt-field">
              <span>Plan Name</span>
              <strong>{ph.planName || 'N/A'}</strong>
            </div>
            <div className="receipt-field">
              <span>Plan Type / Frequency</span>
              <strong>{ph.planType || '—'} • {ph.paymentFrequency || '—'}</strong>
            </div>
            <div className="receipt-field">
              <span>Contact Email</span>
              <strong>{ph.email || '—'}</strong>
            </div>
            <div className="receipt-field">
              <span>Sum Assured</span>
              <strong className="tabular">{ph.sumAssured ? formatINR(ph.sumAssured) : '—'}</strong>
            </div>
            <div className="receipt-field">
              <span>Payment Date & Time</span>
              <strong>{formatDateTime(payment.paymentDate)}</strong>
            </div>
            <div className="receipt-field">
              <span>Payment Mode & Reference</span>
              <strong>{payment.paymentMethod} • <span className="mono">{payment.transactionReference || 'N/A'}</span></strong>
            </div>
            <div className="receipt-field">
              <span>Installment Number</span>
              <strong>{payment.installmentNumber ? `Installment #${payment.installmentNumber}` : 'Ad-hoc / Renewal'}</strong>
            </div>
            <div className="receipt-field">
              <span>Nominee</span>
              <strong>{ph.nomineeName ? `${ph.nomineeName} (${ph.nomineeRelation || 'Nominee'})` : '—'}</strong>
            </div>
          </div>

          <table className="receipt-breakdown">
            <thead>
              <tr>
                <th>Payment Component</th>
                <th style={{ textAlign: 'right', width: 170 }}>Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Base Renewal Premium</td>
                <td style={{ textAlign: 'right' }} className="tabular">{formatINR(payment.baseAmount)}</td>
              </tr>
              <tr>
                <td>Late Fee / Grace Period Interest</td>
                <td style={{ textAlign: 'right' }} className="tabular">{formatINR(payment.lateFee || 0)}</td>
              </tr>
              <tr>
                <td>Applicable GST / Service Tax</td>
                <td style={{ textAlign: 'right' }} className="tabular">{formatINR(payment.gstAmount || 0)}</td>
              </tr>
              <tr className="receipt-total-row">
                <td>Total Amount Received</td>
                <td style={{ textAlign: 'right' }} className="tabular">{formatINR(payment.amount)}</td>
              </tr>
            </tbody>
          </table>

          {payment.remarks && (
            <div style={{ fontSize: 12.5, color: '#334155', marginTop: 10 }}>
              <strong>Remarks:</strong> {payment.remarks}
            </div>
          )}

          <div className="receipt-footer">
            <div>
              <div><strong>Collected By:</strong> {payment.collectedBy?.name || 'System'} ({payment.collectedBy?.role || 'Staff'})</div>
              <div><strong>Reconciliation:</strong> {payment.reconciliationStatus || 'Pending'}</div>
              <div style={{ marginTop: 6, fontStyle: 'italic' }}>
                This is a computer-generated receipt and requires no physical signature.
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ width: 64, height: 64, border: '2px solid #059669', borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 800, color: '#065f46', background: '#ecfdf5', textAlign: 'center', padding: 4 }}>
                VERIFIED<br />PCS<br />LIC-003
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
