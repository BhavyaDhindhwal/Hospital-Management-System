import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import { Async, Badge, Card, EmptyState, Field, FormError, Modal, PageHeader, SearchBox, Table, Tabs } from "../../components/ui";
import { BillModal } from "../../components/Details";
import { fmtDate, fmtMoney, patientCode } from "../../utils";

const ITEM_TYPES = ["consultation", "medicine", "room", "procedure", "other"];
const METHODS = ["cash", "card", "upi", "online", "insurance"];
const blankItem = () => ({ item_description: "", item_type: "consultation", quantity: "1", unit_price: "" });

export default function Billing() {
  const toast = useToast();
  const bills = useLoad(() => api.get("/billing").then((r) => r.data.bills), []);
  const patients = useLoad(() => api.get("/patients").then((r) => r.data.patients), []);
  const appointments = useLoad(() => api.get("/appointments").then((r) => r.data.appointments), []);

  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [viewId, setViewId] = useState(null);
  const [creating, setCreating] = useState(false);

  const all = bills.data || [];
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (b) =>
        (tab === "all" || b.status === tab) &&
        (!q || [b.bill_number, b.patient_name, b.patient_email].some((v) => String(v || "").toLowerCase().includes(q)))
    );
  }, [all, tab, search]);

  const tabs = [
    { value: "all", label: "All", count: all.length },
    ...["pending", "partial", "paid", "cancelled"].map((s) => ({
      value: s, label: s[0].toUpperCase() + s.slice(1), count: all.filter((b) => b.status === s).length,
    })),
  ];

  return (
    <>
      <PageHeader
        title="Billing & Payments"
        subtitle="Create invoices and record payments"
        actions={
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus size={18} /> Create bill
          </button>
        }
      />

      <Card
        title="All Bills"
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Bill no., patient…" />}
        flush
      >
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        <Async state={bills}>
          <Table
            rows={rows}
            empty={<EmptyState title="No bills found" />}
            columns={[
              { header: "Bill no.", render: (b) => <strong>{b.bill_number}</strong> },
              { header: "Patient", render: (b) => (<>{b.patient_name}<small>{b.patient_email}</small></>) },
              { header: "Date", render: (b) => fmtDate(b.bill_date) },
              { header: "Total", className: "num", render: (b) => fmtMoney(b.total_amount) },
              { header: "Status", render: (b) => <Badge status={b.status} /> },
              {
                header: "",
                className: "actions",
                render: (b) => (
                  <button className="btn btn-soft btn-sm" onClick={() => setViewId(b.id)}>
                    {b.status === "paid" || b.status === "cancelled" ? "View" : "View / Pay"}
                  </button>
                ),
              },
            ]}
          />
        </Async>
      </Card>

      {viewId && (
        <BillModal id={viewId} onClose={() => setViewId(null)}>
          {({ bill, balance, reload }) =>
            bill.status !== "cancelled" && balance > 0 ? (
              <PaymentForm
                bill={bill}
                balance={balance}
                onPaid={() => {
                  reload();
                  bills.reload();
                }}
              />
            ) : null
          }
        </BillModal>
      )}

      {creating && (
        <CreateBillModal
          patients={patients.data || []}
          appointments={appointments.data || []}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            bills.reload();
          }}
        />
      )}
    </>
  );
}

function PaymentForm({ bill, balance, onPaid }) {
  const toast = useToast();
  const [amount, setAmount] = useState(String(balance));
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setError("Enter a valid amount.");
    if (value > balance) return setError(`Amount cannot exceed the balance of ${fmtMoney(balance)}.`);

    setBusy(true);
    setError("");

    try {
      const { data } = await api.post(`/billing/${bill.id}/payments`, {
        amount: value, payment_method: method, transaction_reference: reference || undefined,
      });
      toast.success(`Payment recorded. Bill is now ${data.bill_status}.`);
      setAmount(String(data.remaining_amount));
      setReference("");
      onPaid();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="no-print">
      <h4 className="section-title">Record a payment</h4>
      <div className="form-row-3">
        <Field label="Amount (₹)">
          <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Method">
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
          </select>
        </Field>
        <Field label="Reference">
          <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Txn / receipt no." />
        </Field>
      </div>
      <FormError message={error} />
      <button className="btn btn-primary" onClick={submit} disabled={busy}>
        {busy ? "Recording…" : "Record payment"}
      </button>
    </div>
  );
}

function CreateBillModal({ patients, appointments, onClose, onCreated }) {
  const toast = useToast();
  const [patientId, setPatientId] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [items, setItems] = useState([blankItem()]);
  const [tax, setTax] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const patientAppointments = appointments.filter((a) => String(a.patient_id) === patientId);

  const subtotal = items.reduce((sum, i) => sum + Number(i.quantity || 0) * Number(i.unit_price || 0), 0);
  const total = subtotal + Number(tax || 0) - Number(discount || 0);

  const setItem = (index, name, value) =>
    setItems((list) => list.map((item, i) => (i === index ? { ...item, [name]: value } : item)));

  const submit = async () => {
    if (!patientId) return setError("Please select a patient.");

    for (const item of items) {
      if (!item.item_description.trim() || !(Number(item.quantity) > 0) || item.unit_price === "" || Number(item.unit_price) < 0) {
        return setError("Every item needs a description, quantity and price.");
      }
    }

    if (Number(discount) > subtotal + Number(tax || 0)) return setError("Discount cannot exceed subtotal plus tax.");

    setBusy(true);
    setError("");

    try {
      const { data } = await api.post("/billing", {
        patient_id: Number(patientId),
        appointment_id: appointmentId ? Number(appointmentId) : undefined,
        tax_amount: Number(tax || 0),
        discount_amount: Number(discount || 0),
        items: items.map((i) => ({
          item_description: i.item_description.trim(), item_type: i.item_type,
          quantity: Number(i.quantity), unit_price: Number(i.unit_price),
        })),
      });
      toast.success(`Bill ${data.bill.bill_number} created`);
      onCreated();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      size="lg"
      title="Create bill"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "Creating…" : `Create bill · ${fmtMoney(Math.max(total, 0))}`}
          </button>
        </>
      }
    >
      <div className="form-row">
        <Field label="Patient" required>
          <select value={patientId} onChange={(e) => { setPatientId(e.target.value); setAppointmentId(""); }}>
            <option value="">Select patient</option>
            {patients.map((p) => (
              <option key={p.patient_id} value={p.patient_id}>{p.full_name} ({patientCode(p.patient_id)})</option>
            ))}
          </select>
        </Field>
        <Field label="Linked appointment" hint="Optional">
          <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)} disabled={!patientId}>
            <option value="">None</option>
            {patientAppointments.map((a) => (
              <option key={a.id} value={a.id}>#{a.id} · {fmtDate(a.appointment_date)} · {a.doctor_name}</option>
            ))}
          </select>
        </Field>
      </div>

      <span className="field-label" style={{ display: "block", margin: "4px 0 8px" }}>Items *</span>
      <div className="line-items">
        {items.map((item, index) => (
          <div className="line-item bill" key={index}>
            <input placeholder="Description" value={item.item_description} onChange={(e) => setItem(index, "item_description", e.target.value)} aria-label="Description" />
            <select value={item.item_type} onChange={(e) => setItem(index, "item_type", e.target.value)} aria-label="Type">
              {ITEM_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </select>
            <input type="number" min="1" step="1" placeholder="Qty" value={item.quantity} onChange={(e) => setItem(index, "quantity", e.target.value)} aria-label="Quantity" />
            <input type="number" min="0" step="0.01" placeholder="Price" value={item.unit_price} onChange={(e) => setItem(index, "unit_price", e.target.value)} aria-label="Unit price" />
            <button type="button" className="icon-btn" aria-label="Remove item" disabled={items.length === 1} onClick={() => setItems((l) => l.filter((_, i) => i !== index))}>
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-soft btn-sm" onClick={() => setItems((l) => [...l, blankItem()])}>
        <Plus size={15} /> Add item
      </button>

      <div className="form-row" style={{ marginTop: 18 }}>
        <Field label="Tax (₹)"><input type="number" min="0" step="0.01" value={tax} onChange={(e) => setTax(e.target.value)} /></Field>
        <Field label="Discount (₹)"><input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} /></Field>
      </div>

      <div className="totals">
        <div><span>Subtotal</span><span>{fmtMoney(subtotal)}</span></div>
        <div><span>Tax</span><span>{fmtMoney(tax)}</span></div>
        <div><span>Discount</span><span>− {fmtMoney(discount)}</span></div>
        <div className="grand"><span>Total</span><span>{fmtMoney(Math.max(total, 0))}</span></div>
      </div>

      <div style={{ marginTop: 14 }}><FormError message={error} /></div>
    </Modal>
  );
}
