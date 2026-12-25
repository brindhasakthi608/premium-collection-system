import React from 'react';
import { ShieldAlert } from 'lucide-react';

export default function RoleNotice({ requiredRoles = 'Admin or Cashier', currentRole, feature = 'this module' }) {
  return (
    <div className="role-notice">
      <ShieldAlert size={24} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <h3 style={{ margin: '0 0 4px', fontSize: 15 }}>Role-Based Access Restriction</h3>
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55 }}>
          Your current role is <strong>{currentRole}</strong>. Access to <strong>{feature}</strong> is restricted on both the UI and backend API to <strong>{requiredRoles}</strong>.
          You can sign in with a Cashier or Admin demo account to test this feature.
        </p>
      </div>
    </div>
  );
}
