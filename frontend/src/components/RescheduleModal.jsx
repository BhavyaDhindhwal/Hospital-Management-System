import { useState } from "react";
import api, { errMsg } from "../api";
import { useToast } from "../context/ToastContext";
import { fmtDate, fmtTime, todayStr } from "../utils";
import { Field, FormError, Modal } from "./ui";
import SlotPicker from "./SlotPicker";

export default function RescheduleModal({ appointment, onClose, onDone }) {
  const toast = useToast();
  const [date, setDate] = useState(appointment.appointment_date);
  const [time, setTime] = useState(String(appointment.appointment_time).slice(0, 5));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");

    try {
      await api.patch(`/appointments/${appointment.id}/reschedule`, {
        appointment_date: date,
        appointment_time: time,
      });
      toast.success("Appointment rescheduled. It now needs confirmation again.");
      onDone();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Reschedule appointment"
      subtitle={`Currently ${fmtDate(appointment.appointment_date)} at ${fmtTime(appointment.appointment_time)}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || !date || !time}>
            {busy ? "Saving…" : "Reschedule"}
          </button>
        </>
      }
    >
      <Field label="New date" required>
        <input
          type="date"
          min={todayStr()}
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setTime("");
          }}
        />
      </Field>

      <span className="field-label" style={{ display: "block", marginBottom: 8 }}>New time *</span>
      <SlotPicker
        doctorId={appointment.doctor_id}
        date={date}
        value={time}
        onChange={setTime}
        ignoreTime={date === appointment.appointment_date ? appointment.appointment_time : null}
      />

      <div style={{ marginTop: 16 }}>
        <FormError message={error} />
      </div>
    </Modal>
  );
}
