import { useEffect } from "react";
import { AlertTriangle, Inbox, Loader2, Search, X } from "lucide-react";

// ------------------------------------------------------------------
// Page + card building blocks
// ------------------------------------------------------------------

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, flush = false, className = "" }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </div>
      )}
      <div className={flush ? "card-body flush" : "card-body"}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, icon: Icon, tone = "blue", hint }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className={`stat-icon tone-${tone}`}>{Icon && <Icon size={20} />}</div>
      </div>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

// ------------------------------------------------------------------
// Status badge
// ------------------------------------------------------------------

const TONES = {
  pending: "warn",
  partial: "warn",
  maintenance: "warn",
  confirmed: "info",
  admitted: "info",
  occupied: "info",
  completed: "success",
  paid: "success",
  discharged: "success",
  available: "success",
  active: "success",
  cancelled: "danger",
  inactive: "danger",
  failed: "danger",
  refunded: "muted",
};

export function Badge({ status, children }) {
  const key = String(status || "").toLowerCase();
  const tone = TONES[key] || "muted";
  const label = children ?? (key ? key.charAt(0).toUpperCase() + key.slice(1) : "—");
  return <span className={`badge badge-${tone}`}>{label}</span>;
}

// ------------------------------------------------------------------
// States
// ------------------------------------------------------------------

export function Loading({ label = "Loading…" }) {
  return (
    <div className="state-box">
      <Loader2 className="spin" size={26} />
      <p>{label}</p>
    </div>
  );
}

export function EmptyState({ title = "Nothing here yet", text, action }) {
  return (
    <div className="state-box">
      <div className="state-icon">
        <Inbox size={26} />
      </div>
      <h4>{title}</h4>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="error-box" role="alert">
      <AlertTriangle size={20} />
      <div>
        <strong>Couldn’t load this data</strong>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/** Convenience wrapper: shows loading / error before rendering children. */
export function Async({ state, children, empty }) {
  if (state.loading && !state.data) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  if (empty) return empty;
  return children;
}

// ------------------------------------------------------------------
// Table
// ------------------------------------------------------------------

export function Table({ columns, rows, rowKey = "id", empty, onRowClick }) {
  if (!rows || rows.length === 0) {
    return empty || <EmptyState />;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={c.className}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row[rowKey] ?? index}
              className={onRowClick ? "clickable" : ""}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((c) => (
                <td key={c.header} className={c.className}>
                  {c.render ? c.render(row) : row[c.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------
// Forms
// ------------------------------------------------------------------

export function Field({ label, children, hint, required, className = "" }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">
        {label}
        {required && <em> *</em>}
      </span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search…" }) {
  return (
    <div className="search-box">
      <Search size={17} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          className={value === t.value ? "tab active" : "tab"}
          onClick={() => onChange(t.value)}
        >
          {t.label}
          {t.count !== undefined && <span className="tab-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <div className="form-error" role="alert">
      {message}
    </div>
  );
}

// ------------------------------------------------------------------
// Modal + confirm
// ------------------------------------------------------------------

export function Modal({ title, subtitle, onClose, children, footer, size = "md" }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={danger ? "btn btn-danger" : "btn btn-primary"}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-text">{message}</p>
    </Modal>
  );
}

/** Label / value grid used in detail modals. */
export function DetailGrid({ items }) {
  return (
    <dl className="detail-grid">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || value === 0 ? value : "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
