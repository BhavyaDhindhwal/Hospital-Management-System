import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import api, { errMsg } from "../api";
import useLoad from "../hooks/useLoad";
import { useToast } from "../context/ToastContext";
import { fmtDate, fmtTime } from "../utils";
import { Field, FormError, Modal } from "./ui";

/** Unique patients derived from a doctor's appointments. */
export function patientsFromAppointments(appointments) {
  const map = new Map();
  appointments.forEach((a) => {
    if (!map.has(a.patient_id)) map.set(a.patient_id, { id: a.patient_id, name: a.patient_name });
  });
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const apptLabel = (a) => `#${a.id} · ${fmtDate(a.appointment_date)} ${fmtTime(a.appointment_time)}`;

// ------------------------------------------------------------------
// Medical record: create / edit
// ------------------------------------------------------------------
export function RecordFormModal({ record, preset, appointments, records, onClose, onSaved }) {
  const toast = useToast();
  const editing = Boolean(record);
  const patients = patientsFromAppointments(appointments);

  const [patientId, setPatientId] = useState(String(preset?.patient_id || ""));
  const [appointmentId, setAppointmentId] = useState(String(preset?.appointment_id || ""));
  const [form, setForm] = useState({
    diagnosis: record?.diagnosis || "",
    symptoms: record?.symptoms || "",
    treatment: record?.treatment || "",
    notes: record?.notes || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  // Appointments that can still receive a record
  const recorded = new Set((records || []).map((r) => r.appointment_id).filter(Boolean));
  const choices = appointments.filter(
    (a) => String(a.patient_id) === patientId && a.status !== "cancelled" && !recorded.has(a.id)
  );

  const submit = async () => {
    if (!form.diagnosis.trim()) return setError("Diagnosis is required.");
    if (!editing && !patientId) return setError("Please select a patient.");

    setBusy(true);
    setError("");

    try {
      if (editing) {
        await api.put(`/medical-records/${record.id}`, form);
        toast.success("Medical record updated");
      } else {
        await api.post("/medical-records", {
          patient_id: Number(patientId),
          appointment_id: appointmentId ? Number(appointmentId) : undefined,
          ...form,
        });
        toast.success("Medical record saved");
      }
      onSaved();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      size="lg"
      title={editing ? "Edit medical record" : "New medical record"}
      subtitle={editing ? record.patient_name : undefined}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? "Saving…" : "Save record"}</button>
        </>
      }
    >
      {!editing && (
        <div className="form-row">
          <Field label="Patient" required hint={patients.length === 0 ? "Patients appear here once they book with you." : undefined}>
            <select value={patientId} onChange={(e) => { setPatientId(e.target.value); setAppointmentId(""); }}>
              <option value="">Select patient</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Appointment" hint="Optional. Each appointment can have one record.">
            <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)} disabled={!patientId}>
              <option value="">Not linked</option>
              {choices.map((a) => <option key={a.id} value={a.id}>{apptLabel(a)}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Diagnosis" required><input value={form.diagnosis} onChange={set("diagnosis")} /></Field>
      <Field label="Symptoms"><textarea value={form.symptoms} onChange={set("symptoms")} /></Field>
      <Field label="Treatment"><textarea value={form.treatment} onChange={set("treatment")} /></Field>
      <Field label="Notes"><textarea value={form.notes} onChange={set("notes")} /></Field>
      <FormError message={error} />
    </Modal>
  );
}

// ------------------------------------------------------------------
// Prescription: create
// ------------------------------------------------------------------
const blankItem = () => ({ medicine_id: "", dosage: "", frequency: "", duration: "", quantity: "1" });

export function PrescriptionFormModal({ preset, appointments, onClose, onSaved }) {
  const toast = useToast();
  const meds = useLoad(() => api.get("/medicines").then((r) => r.data.medicines), []);
  const patients = patientsFromAppointments(appointments);

  const [patientId, setPatientId] = useState(String(preset?.patient_id || ""));
  const [appointmentId, setAppointmentId] = useState(String(preset?.appointment_id || ""));
  const [instructions, setInstructions] = useState("");
  const [items, setItems] = useState([blankItem()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const choices = appointments.filter((a) => String(a.patient_id) === patientId && a.status !== "cancelled");
  const setItem = (i, name, value) => setItems((l) => l.map((it, idx) => (idx === i ? { ...it, [name]: value } : it)));

  const submit = async () => {
    if (!patientId) return setError("Please select a patient.");
    if (items.some((i) => !i.medicine_id || !(Number(i.quantity) > 0))) {
      return setError("Every row needs a medicine and a quantity.");
    }

    setBusy(true);
    setError("");

    try {
      await api.post("/prescriptions", {
        patient_id: Number(patientId),
        appointment_id: appointmentId ? Number(appointmentId) : undefined,
        instructions: instructions || undefined,
        items: items.map((i) => ({ ...i, medicine_id: Number(i.medicine_id), quantity: Number(i.quantity) })),
      });
      toast.success("Prescription created");
      onSaved();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      size="lg"
      title="New prescription"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? "Saving…" : "Create prescription"}</button>
        </>
      }
    >
      <div className="form-row">
        <Field label="Patient" required>
          <select value={patientId} onChange={(e) => { setPatientId(e.target.value); setAppointmentId(""); }}>
            <option value="">Select patient</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Appointment" hint="Optional">
          <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)} disabled={!patientId}>
            <option value="">Not linked</option>
            {choices.map((a) => <option key={a.id} value={a.id}>{apptLabel(a)}</option>)}
          </select>
        </Field>
      </div>

      <span className="field-label" style={{ display: "block", margin: "4px 0 8px" }}>Medicines *</span>
      <div className="line-items">
        {items.map((item, i) => (
          <div className="line-item rx" key={i}>
            <select value={item.medicine_id} onChange={(e) => setItem(i, "medicine_id", e.target.value)} aria-label="Medicine">
              <option value="">Select medicine</option>
              {(meds.data || []).map((m) => <option key={m.id} value={m.id}>{m.medicine_name}</option>)}
            </select>
            <input placeholder="Dosage" value={item.dosage} onChange={(e) => setItem(i, "dosage", e.target.value)} aria-label="Dosage" />
            <input placeholder="Frequency" value={item.frequency} onChange={(e) => setItem(i, "frequency", e.target.value)} aria-label="Frequency" />
            <input placeholder="Duration" value={item.duration} onChange={(e) => setItem(i, "duration", e.target.value)} aria-label="Duration" />
            <input type="number" min="1" step="1" placeholder="Qty" value={item.quantity} onChange={(e) => setItem(i, "quantity", e.target.value)} aria-label="Quantity" />
            <button type="button" className="icon-btn" aria-label="Remove medicine" disabled={items.length === 1} onClick={() => setItems((l) => l.filter((_, idx) => idx !== i))}>
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-soft btn-sm" onClick={() => setItems((l) => [...l, blankItem()])}>
        <Plus size={15} /> Add medicine
      </button>
      <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--muted)" }}>
        Example — Dosage: 500mg · Frequency: twice daily · Duration: 5 days
      </p>

      <Field label="General instructions" className="field-spaced">
        <textarea style={{ marginTop: 6 }} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. Take after meals. Avoid cold drinks." />
      </Field>
      <FormError message={error} />
    </Modal>
  );
}
