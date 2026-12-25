import React from 'react';
import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title = 'No records found', description = 'Try adjusting your filters or adding a new record.', action }) {
  return (
    <div className="empty-state">
      <Icon size={36} />
      <h4>{title}</h4>
      <p style={{ margin: '0 auto 14px', maxWidth: 360, fontSize: 13 }}>{description}</p>
      {action}
    </div>
  );
}
