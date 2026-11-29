import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import { Async, Card, EmptyState, Field, FormError, PageHeader, SearchBox } from "../../components/ui";
import SlotPicker from "../../components/SlotPicker";
import { fmtDate, fmtMoney, fmtTime, initials, todayStr } from "../../utils";

export default function Book() {
  const toast = useToast();
  const navigate = useNavigate();
  const doctors = useLoad(() => api.get("/doctors").then((r) => r.data.doctors), []);
  const departments = useLoad(() => api.get("/departments").then((r) => r.data.departments), []);

  const [dept, setDept] = useState("");
  const [search, setSearch] = useState("");
  const [doctor, setDoctor] = useState(null);
  const [date, setDate] = useState(todayStr(1));
  const [time, setTime] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (doctors.data || []).filter(
      (d) => (!dept || String(d.department_id) === dept) &&
        (!q || [d.full_name, d.specialization, d.department_name].some((v) => String(v || "").toLowerCase().includes(q)))
    );
  }, [doctors.data, dept, search]);

  const submit = async () => {
    if (!doctor || !date || !time) return setError("Please choose a doctor, date and time.");

    setBusy(true);
    setError("");

    try {
      await api.post("/appointments", {
        doctor_id: doctor.id, appointment_date: date, appointment_time: time, reason: reason.trim() || undefined,
      });
      toast.success("Appointment requested. The doctor will confirm it shortly.");
      navigate("/patient/appointments");
    } catch (err) {
      setError(errMsg(err));
      setTime("");
    } finally {
      setBusy(false);
    }
  };

  const step = !doctor ? 1 : !time ? 2 : 3;

  return (
    <>
      <PageHeader title="Book an Appointment" subtitle="Pick a doctor, then a date and time that suits you" />

      <div className="steps">
        {["Choose doctor", "Date & time", "Confirm"].map((label, i) => (
          <div key={label} className={`step ${step > i + 1 ? "done" : step === i + 1 ? "current" : ""}`}>
            <span>{step > i + 1 ? "✓" : i + 1}</span>{label}
          </div>
        ))}
      </div>

      <Card
        title="1. Choose a doctor"
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Name or speciality…" />}
      >
        <div className="toolbar" style={{ padding: "0 0 16px" }}>
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department">
            <option value="">All departments</option>
            {(departments.data || []).map((d) => <option key={d.id} value={d.id}>{d.department_name}</option>)}
          </select>
        </div>

        <Async state={doctors}>
          {filtered.length === 0 ? (
            <EmptyState title="No doctors found" text="Try another department or search." />
          ) : (
            <div className="doctor-grid">
              {filtered.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={doctor?.id === d.id ? "doctor-card selected" : "doctor-card"}
                  onClick={() => { setDoctor(d); setTime(""); setError(""); }}
                >
                  <div className="avatar">{initials(d.full_name)}</div>
                  <h4>{d.full_name}</h4>
                  <p>{d.specialization || d.department_name}</p>
                  <p>{d.qualification}</p>
                  <div className="meta">
                    <span>{d.experience_years} yrs experience</span>
                    <strong>{fmtMoney(d.consultation_fee)}</strong>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Async>
      </Card>

      {doctor && (
        <Card title="2. Select date & time" subtitle={`With ${doctor.full_name}`}>
          <Field label="Date" required className="" >
            <input
              type="date" min={todayStr()} value={date} style={{ maxWidth: 240 }}
              onChange={(e) => { setDate(e.target.value); setTime(""); }}
            />
          </Field>
          <span className="field-label" style={{ display: "block", marginBottom: 8 }}>Available times *</span>
          <SlotPicker doctorId={doctor.id} date={date} value={time} onChange={setTime} />
        </Card>
      )}

      {doctor && time && (
        <Card title="3. Confirm">
          <div className="alert info">
            <CheckCircle2 size={20} />
            <div>
              <strong>{doctor.full_name}</strong>
              {fmtDate(date)} at {fmtTime(time)} · Consultation fee {fmtMoney(doctor.consultation_fee)}
            </div>
          </div>
          <Field label="Reason for visit" hint="Optional, but it helps the doctor prepare.">
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </Field>
          <FormError message={error} />
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? "Booking…" : "Request appointment"}
          </button>
        </Card>
      )}
    </>
  );
}
