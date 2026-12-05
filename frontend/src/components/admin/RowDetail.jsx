import { Eye } from 'lucide-react';
import Modal from '../ui/Modal.jsx';

/**
 * Mobile helpers for admin tables. On narrow screens the tables hide their secondary columns
 * (`.hide-mobile`) and show a trailing "details" button (`.only-mobile`) that opens a dialog
 * listing every field of the row, so no data is lost on a portrait phone.
 */

/** Trailing table cell with the "details" button — only visible on mobile. */
export function RowDetailCell({ onOpen }) {
  return (
    <td className="only-mobile cell-detail">
      <button
        type="button"
        className="btn btn--ghost btn--icon btn--sm"
        aria-label="Xem chi tiết"
        onClick={(e) => {
          e.stopPropagation(); // rows may be clickable (orders, discounts)
          onOpen();
        }}
      >
        <Eye size={16} />
      </button>
    </td>
  );
}

/** Matching header cell for the column above. */
export function RowDetailHead() {
  return <th className="only-mobile" aria-label="Chi tiết" />;
}

/**
 * @param {{ open: boolean, onClose: () => void, title: string,
 *           fields: { label: string, value: import('react').ReactNode }[],
 *           actions?: import('react').ReactNode, children?: import('react').ReactNode }} props
 */
export function RowDetailSheet({ open, onClose, title, fields, actions, children }) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={actions}>
      <dl className="detail-list">
        {fields.map((f) => (
          <div key={f.label} className="detail-list__row">
            <dt>{f.label}</dt>
            <dd>{f.value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      {children}
    </Modal>
  );
}
