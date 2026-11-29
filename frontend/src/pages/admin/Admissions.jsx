import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import { Async, Badge, Card, ConfirmDialog, EmptyState, Field, FormError, Modal, PageHeader, Table, Tabs } from "../../components/ui";
import { fmtDateTime, fmtMoney, patientCode, titleCase } from "../../utils";

const ROOM_TYPES = ["general", "private", "icu", "emergency", "operation"];

export default function Admissions() {
  const [tab, setTab] = useState("admissions");
  const admissions = useLoad(() => api.get("/admissions").then((r) => r.data.admissions), []);
  const rooms = useLoad(() => api.get("/admissions/rooms").then((r) => r.data.rooms), []);

  const refresh = () => {
    admissions.reload();
    rooms.reload();
  };

  const active = (admissions.data || []).filter((a) => a.status === "admitted");

  return (
    <>
      <PageHeader title="Admissions & Rooms" subtitle="Admit patients, discharge them and manage rooms" />

      <Card flush>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "admissions", label: "Admissions", count: active.length },
            { value: "rooms", label: "Rooms", count: (rooms.data || []).length },
          ]}
        />
        <div style={{ height: 8 }} />
        {tab === "admissions" ? (
          <AdmissionsTab state={admissions} rooms={rooms.data || []} onChanged={refresh} />
        ) : (
          <RoomsTab state={rooms} active={active} onChanged={refresh} />
        )}
      </Card>
    </>
  );
}

function AdmissionsTab({ state, rooms, onChanged }) {
  const toast = useToast();
  const [filter, setFilter] = useState("admitted");
  const [admitting, setAdmitting] = useState(false);
  const [discharging, setDischarging] = useState(null);
  const [busy, setBusy] = useState(false);

  const all = state.data || [];
  const rows = all.filter((a) => filter === "all" || a.status === filter);

  const discharge = async () => {
    setBusy(true);

    try {
      await api.put(`/admissions/${discharging.id}/discharge`);
      toast.success(`${discharging.patient_name} discharged`);
      setDischarging(null);
      onChanged();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter admissions">
          <option value="admitted">Currently admitted</option>
          <option value="discharged">Discharged</option>
          <option value="all">All</option>
        </select>
        <button className="btn btn-primary" style={{ marginLeft: "auto" }} onClick={() => setAdmitting(true)}>
          <Plus size={18} /> Admit patient
        </button>
      </div>

      <Async state={state}>
        <Table
          rows={rows}
          empty={<EmptyState title="No admissions" text="Nothing matches this filter." />}
          columns={[
            { header: "Patient", render: (a) => (<><strong>{a.patient_name}</strong><small>{patientCode(a.patient_id)}</small></>) },
            { header: "Room", render: (a) => (<>{a.room_number}<small>{titleCase(a.room_type)} · {fmtMoney(a.daily_charge)}/day</small></>) },
            { header: "Admitted", render: (a) => fmtDateTime(a.admitted_on) },
            { header: "Discharged", render: (a) => (a.discharged_on ? fmtDateTime(a.discharged_on) : "—") },
            { header: "Reason", render: (a) => a.admission_reason || "—" },
            { header: "Status", render: (a) => <Badge status={a.status} /> },
            {
              header: "",
              className: "actions",
              render: (a) =>
                a.status === "admitted" ? (
                  <button className="btn btn-soft-success btn-sm" onClick={() => setDischarging(a)}>Discharge</button>
                ) : null,
            },
          ]}
        />
      </Async>

      {admitting && (
        <AdmitModal
          rooms={rooms.filter((r) => r.status === "available")}
          admittedPatientIds={all.filter((a) => a.status === "admitted").map((a) => a.patient_id)}
          onClose={() => setAdmitting(false)}
          onDone={() => {
            setAdmitting(false);
            onChanged();
          }}
        />
      )}

      {discharging && (
        <ConfirmDialog
          title="Discharge patient?"
          message={`${discharging.patient_name} will be discharged and room ${discharging.room_number} will become available.`}
          confirmLabel="Discharge"
          busy={busy}
          onConfirm={discharge}
          onCancel={() => setDischarging(null)}
        />
      )}
    </>
  );
}

function AdmitModal({ rooms, admittedPatientIds, onClose, onDone }) {
  const toast = useToast();
  const patients = useLoad(() => api.get("/patients").then((r) => r.data.patients), []);
  const [patientId, setPatientId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const eligible = (patients.data || []).filter(
    (p) => Number(p.is_active) === 1 && !admittedPatientIds.includes(p.patient_id)
  );

  const submit = async () => {
    if (!patientId || !roomId) return setError("Select a patient and a room.");

    setBusy(true);
    setError("");

    try {
      await api.post("/admissions", { patient_id: Number(patientId), room_id: Number(roomId), admission_reason: reason || undefined });
      toast.success("Patient admitted");
      onDone();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Admit patient"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? "Admitting…" : "Admit"}</button>
        </>
      }
    >
      <Field label="Patient" required>
        <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
          <option value="">Select patient</option>
          {eligible.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.full_name} ({patientCode(p.patient_id)})</option>)}
        </select>
      </Field>
      <Field label="Room" required hint={rooms.length === 0 ? "No rooms are available right now." : undefined}>
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
          <option value="">Select available room</option>
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.room_number} · {titleCase(r.room_type)} · {fmtMoney(r.daily_charge)}/day</option>)}
        </select>
      </Field>
      <Field label="Reason for admission">
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <FormError message={error} />
    </Modal>
  );
}

function RoomsTab({ state, active, onChanged }) {
  const toast = useToast();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const occupant = useMemo(
    () => Object.fromEntries(active.map((a) => [a.room_id, a.patient_name])),
    [active]
  );

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const openNew = () => {
    setForm({ room_number: "", room_type: "general", floor_number: "", daily_charge: "", status: "available" });
    setError("");
    setEditing("new");
  };

  const openEdit = (r) => {
    setForm({ room_number: r.room_number, room_type: r.room_type, floor_number: r.floor_number ?? "", daily_charge: r.daily_charge, status: r.status });
    setError("");
    setEditing(r);
  };

  const save = async () => {
    const isNew = editing === "new";
    if (isNew && !form.room_number.trim()) return setError("Room number is required.");

    setBusy(true);
    setError("");

    try {
      if (isNew) {
        await api.post("/admissions/rooms", form);
        toast.success("Room added");
      } else {
        const body = { room_type: form.room_type, floor_number: form.floor_number, daily_charge: form.daily_charge };
        if (editing.status !== "occupied") body.status = form.status;
        await api.put(`/admissions/rooms/${editing.id}`, body);
        toast.success("Room updated");
      }
      setEditing(null);
      onChanged();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const rooms = state.data || [];

  return (
    <>
      <div className="toolbar">
        <button className="btn btn-primary" style={{ marginLeft: "auto" }} onClick={openNew}>
          <Plus size={18} /> Add room
        </button>
      </div>

      <Async state={state}>
        {rooms.length === 0 ? (
          <EmptyState title="No rooms yet" text="Add rooms so patients can be admitted." />
        ) : (
          <div className="room-grid">
            {rooms.map((r) => (
              <div className="room-card" key={r.id}>
                <div className="row">
                  <h4>{r.room_number}</h4>
                  <Badge status={r.status} />
                </div>
                <p>{r.room_type} · Floor {r.floor_number ?? "—"}</p>
                <p style={{ margin: "0 0 12px", color: "var(--text)" }}>
                  <strong>{fmtMoney(r.daily_charge)}</strong> / day
                </p>
                {occupant[r.id] && (
                  <p style={{ margin: "0 0 12px", textTransform: "none" }}>Patient: {occupant[r.id]}</p>
                )}
                <button className="btn btn-ghost btn-sm" onClick={() => openEdit(r)}>Edit</button>
              </div>
            ))}
          </div>
        )}
      </Async>

      {editing && (
        <Modal
          title={editing === "new" ? "Add room" : `Edit room ${editing.room_number}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            </>
          }
        >
          <div className="form-row">
            <Field label="Room number" required>
              <input value={form.room_number} onChange={set("room_number")} disabled={editing !== "new"} />
            </Field>
            <Field label="Type" required>
              <select value={form.room_type} onChange={set("room_type")}>
                {ROOM_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
              </select>
            </Field>
          </div>
          <div className="form-row">
            <Field label="Floor"><input type="number" value={form.floor_number} onChange={set("floor_number")} /></Field>
            <Field label="Daily charge (₹)"><input type="number" min="0" step="0.01" value={form.daily_charge} onChange={set("daily_charge")} /></Field>
          </div>
          {editing !== "new" && (
            <Field
              label="Status"
              hint={editing.status === "occupied" ? "Occupied rooms change status automatically when the patient is discharged." : undefined}
            >
              <select value={form.status} onChange={set("status")} disabled={editing.status === "occupied"}>
                {editing.status === "occupied" && <option value="occupied">Occupied</option>}
                <option value="available">Available</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </Field>
          )}
          <FormError message={error} />
        </Modal>
      )}
    </>
  );
}
