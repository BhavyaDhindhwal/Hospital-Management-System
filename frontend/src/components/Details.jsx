import { Printer } from "lucide-react";
import api from "../api";
import useLoad from "../hooks/useLoad";
import { Async, DetailGrid, Modal } from "./ui";
import { fmtDate, fmtDateTime, fmtMoney, fmtTime } from "../utils";
import { Badge } from "./ui";

const closeButton = (onClose) => (
  <button className="btn btn-ghost" onClick={onClose}>Close</button>
);

export function RecordModal({ record, onClose }) {
  return (
    <Modal
      title="Medical record"
      subtitle={fmtDateTime(record.record_date)}
      onClose={onClose}
      footer={closeButton(onClose)}
    >
      <DetailGrid
        items={[
          ["Patient", record.patient_name],
          ["Doctor", record.doctor_name],
          ["Speciality", record.specialization],
          [
            "Linked appointment",
            record.appointment_id
              ? `#${record.appointment_id}${record.appointment_date ? ` · ${fmtDate(record.appointment_date)}` : ""}`
              : "Walk-in / none",
          ],
        ]}
      />
      <h4 className="section-title">Diagnosis</h4>
      <div className="note-box">{record.diagnosis}</div>
      {record.symptoms && (<><h4 className="section-title">Symptoms</h4><div className="note-box">{record.symptoms}</div></>)}
      {record.treatment && (<><h4 className="section-title">Treatment</h4><div className="note-box">{record.treatment}</div></>)}
      {record.notes && (<><h4 className="section-title">Notes</h4><div className="note-box">{record.notes}</div></>)}
    </Modal>
  );
}

export function PrescriptionModal({ id, onClose }) {
  const state = useLoad(() => api.get(`/prescriptions/${id}`).then((r) => r.data), [id]);
  const rx = state.data?.prescription;
  const items = state.data?.items || [];

  return (
    <Modal
      size="lg"
      title={`Prescription #${id}`}
      subtitle={rx ? fmtDateTime(rx.prescription_date) : ""}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost no-print" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </button>
          {closeButton(onClose)}
        </>
      }
    >
      <Async state={state}>
        {rx && (
          <div className="print-area">
            <DetailGrid
              items={[
                ["Patient", rx.patient_name],
                ["Doctor", rx.doctor_name],
                ["Date", fmtDateTime(rx.prescription_date)],
              ]}
            />

            <h4 className="section-title">Medicines</h4>
            <div className="table-wrap">
              <table className="mini-table">
                <thead>
                  <tr>
                    <th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th className="num">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td>
                        <strong>{i.medicine_name}</strong>
                        {i.instructions && <small style={{ display: "block", color: "var(--muted)" }}>{i.instructions}</small>}
                      </td>
                      <td>{i.dosage || "—"}</td>
                      <td>{i.frequency || "—"}</td>
                      <td>{i.duration || "—"}</td>
                      <td className="num">{i.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {rx.instructions && (
              <>
                <h4 className="section-title">General instructions</h4>
                <div className="note-box">{rx.instructions}</div>
              </>
            )}
          </div>
        )}
      </Async>
    </Modal>
  );
}

export function BillModal({ id, onClose, children }) {
  const state = useLoad(() => api.get(`/billing/${id}`).then((r) => r.data), [id]);
  const { bill, items = [], payments = [] } = state.data || {};

  const paid = payments
    .filter((p) => p.payment_status === "completed")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const balance = bill ? Number(bill.total_amount) - paid : 0;

  return (
    <Modal
      size="lg"
      title={bill ? `Bill ${bill.bill_number}` : "Bill"}
      subtitle={bill ? fmtDateTime(bill.bill_date) : ""}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost no-print" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </button>
          {closeButton(onClose)}
        </>
      }
    >
      <Async state={state}>
        {bill && (
          <div className="print-area">
            <DetailGrid
              items={[
                ["Patient", bill.patient_name],
                ["Bill date", fmtDate(bill.bill_date)],
                ["Status", <Badge key="s" status={bill.status} />],
              ]}
            />

            <h4 className="section-title">Items</h4>
            <div className="table-wrap">
              <table className="mini-table">
                <thead>
                  <tr><th>Description</th><th>Type</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Total</th></tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td>{i.item_description}</td>
                      <td style={{ textTransform: "capitalize" }}>{i.item_type}</td>
                      <td className="num">{i.quantity}</td>
                      <td className="num">{fmtMoney(i.unit_price)}</td>
                      <td className="num">{fmtMoney(i.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="totals">
              <div><span>Subtotal</span><span>{fmtMoney(bill.subtotal)}</span></div>
              <div><span>Tax</span><span>{fmtMoney(bill.tax_amount)}</span></div>
              <div><span>Discount</span><span>− {fmtMoney(bill.discount_amount)}</span></div>
              <div className="grand"><span>Total</span><span>{fmtMoney(bill.total_amount)}</span></div>
              <div><span>Paid</span><span>{fmtMoney(paid)}</span></div>
              <div style={{ fontWeight: 700, color: balance > 0 ? "var(--danger)" : "var(--success)" }}>
                <span>Balance due</span><span>{fmtMoney(balance)}</span>
              </div>
            </div>

            <h4 className="section-title">Payments</h4>
            {payments.length === 0 ? (
              <p style={{ color: "var(--muted)", fontSize: 14 }}>No payments recorded yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="mini-table">
                  <thead>
                    <tr><th>Date</th><th>Method</th><th>Reference</th><th>Status</th><th className="num">Amount</th></tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td>{fmtDate(p.payment_date)} <small style={{ color: "var(--muted)" }}>{fmtTime(new Date(p.payment_date).toTimeString().slice(0, 5))}</small></td>
                        <td style={{ textTransform: "uppercase" }}>{p.payment_method}</td>
                        <td>{p.transaction_reference || "—"}</td>
                        <td><Badge status={p.payment_status} /></td>
                        <td className="num">{fmtMoney(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {bill && children && children({ bill, balance, reload: state.reload })}
      </Async>
    </Modal>
  );
}
