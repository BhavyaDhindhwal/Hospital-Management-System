import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import { Async, Card, Field, FormError, PageHeader } from "../../components/ui";
import { ageFromDob, patientCode, todayStr } from "../../utils";

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function Profile() {
  const toast = useToast();
  const location = useLocation();
  const state = useLoad(() => api.get("/patients/me").then((r) => r.data.patient), []);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const p = state.data;
    if (p) {
      setForm({
        full_name: p.full_name || "", phone: p.phone || "", date_of_birth: p.date_of_birth || "",
        gender: p.gender || "", blood_group: p.blood_group || "", address: p.address || "",
        emergency_contact: p.emergency_contact || "", allergies: p.allergies || "",
      });
    }
  }, [state.data]);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const save = async () => {
    if (!form.full_name.trim()) return setError("Full name is required.");

    setBusy(true);
    setError("");

    try {
      await api.put("/patients/me", form);
      // keep the name shown in the sidebar in sync
      const stored = JSON.parse(localStorage.getItem("hms_user") || "{}");
      localStorage.setItem("hms_user", JSON.stringify({ ...stored, full_name: form.full_name.trim() }));
      toast.success("Profile saved");
      state.reload();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const p = state.data;
  const incomplete = p && (!p.date_of_birth || !p.gender || !p.blood_group);

  return (
    <>
      <PageHeader title="My Profile" subtitle={p ? `Patient ID ${patientCode(p.patient_id)}` : ""} />

      {location.state?.welcome && (
        <div className="alert info">
          <div><strong>Welcome to CarePoint!</strong>Please complete your details so doctors have the information they need.</div>
        </div>
      )}
      {incomplete && !location.state?.welcome && (
        <div className="alert">
          <div><strong>Your profile is incomplete</strong>Adding date of birth, gender and blood group helps your doctors.</div>
        </div>
      )}

      <Async state={state}>
        {form && (
          <Card title="Personal details" subtitle={p.email}>
            <div className="form-row">
              <Field label="Full name" required><input value={form.full_name} onChange={set("full_name")} /></Field>
              <Field label="Phone"><input value={form.phone} onChange={set("phone")} /></Field>
            </div>
            <div className="form-row-3">
              <Field label="Date of birth" hint={form.date_of_birth ? `${ageFromDob(form.date_of_birth)} years` : undefined}>
                <input type="date" max={todayStr()} value={form.date_of_birth} onChange={set("date_of_birth")} />
              </Field>
              <Field label="Gender">
                <select value={form.gender} onChange={set("gender")}>
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Blood group">
                <select value={form.blood_group} onChange={set("blood_group")}>
                  <option value="">Select</option>
                  {BLOOD.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Address"><textarea value={form.address} onChange={set("address")} /></Field>
            <div className="form-row">
              <Field label="Emergency contact"><input value={form.emergency_contact} onChange={set("emergency_contact")} placeholder="Name / phone" /></Field>
              <Field label="Allergies"><input value={form.allergies} onChange={set("allergies")} placeholder="e.g. Penicillin" /></Field>
            </div>
            <FormError message={error} />
            <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          </Card>
        )}
      </Async>
    </>
  );
}
