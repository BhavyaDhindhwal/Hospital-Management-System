import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import {
  Async, Card, ConfirmDialog, EmptyState, Field, FormError, Modal, PageHeader, SearchBox, Table,
} from "../../components/ui";
import { fmtMoney } from "../../utils";

const EMPTY = {
  full_name: "", email: "", phone: "", password: "", department_id: "",
  license_number: "", specialization: "", qualification: "",
  experience_years: "0", consultation_fee: "0", bio: "",
};

export default function Doctors() {
  const toast = useToast();
  const doctors = useLoad(() => api.get("/doctors").then((r) => r.data.doctors), []);
  const departments = useLoad(() => api.get("/departments").then((r) => r.data.departments), []);

  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (doctors.data || []).filter(
      (d) =>
        (!dept || String(d.department_id) === dept) &&
        (!q ||
          [d.full_name, d.email, d.specialization, d.license_number]
            .some((v) => String(v || "").toLowerCase().includes(q)))
    );
  }, [doctors.data, search, dept]);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const openNew = () => {
    setForm({ ...EMPTY, department_id: departments.data?.[0]?.id ? String(departments.data[0].id) : "" });
    setError("");
    setEditing("new");
  };

  const openEdit = (d) => {
    setForm({
      full_name: d.full_name, email: d.email, phone: d.phone || "", password: "",
      department_id: String(d.department_id), license_number: d.license_number,
      specialization: d.specialization || "", qualification: d.qualification || "",
      experience_years: String(d.experience_years ?? 0),
      consultation_fee: String(d.consultation_fee ?? 0), bio: d.bio || "",
    });
    setError("");
    setEditing(d);
  };

  const save = async () => {
    const isNew = editing === "new";

    if (!form.full_name.trim() || !form.email.trim() || !form.license_number.trim() || !form.department_id) {
      setError("Name, email, department and license number are required.");
      return;
    }

    if (isNew && form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    const payload = {
      full_name: form.full_name, email: form.email, phone: form.phone,
      department_id: Number(form.department_id), license_number: form.license_number,
      specialization: form.specialization, qualification: form.qualification,
      experience_years: Number(form.experience_years || 0),
      consultation_fee: Number(form.consultation_fee || 0), bio: form.bio,
    };
    if (isNew) payload.password = form.password;

    setBusy(true);
    setError("");

    try {
      if (isNew) {
        await api.post("/doctors", payload);
        toast.success("Doctor added");
      } else {
        await api.put(`/doctors/${editing.id}`, payload);
        toast.success("Doctor updated");
      }
      setEditing(null);
      doctors.reload();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const deactivate = async () => {
    setBusy(true);

    try {
      await api.delete(`/doctors/${removing.id}`);
      toast.success("Doctor deactivated");
      setRemoving(null);
      doctors.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Doctors"
        subtitle="Manage the medical staff directory"
        actions={
          <button className="btn btn-primary" onClick={openNew} disabled={!departments.data?.length}>
            <Plus size={18} /> Add doctor
          </button>
        }
      />

      {departments.data && departments.data.length === 0 && (
        <div className="alert info">
          <div>
            <strong>Add a department first</strong>
            Doctors must belong to a department. Create one under “Departments”.
          </div>
        </div>
      )}

      <Card
        title="Doctor Directory"
        subtitle={`${filtered.length} doctor${filtered.length === 1 ? "" : "s"}`}
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Name, speciality, license…" />}
        flush
      >
        <div className="toolbar">
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {(departments.data || []).map((d) => (
              <option key={d.id} value={d.id}>{d.department_name}</option>
            ))}
          </select>
        </div>

        <Async state={doctors}>
          <Table
            rows={filtered}
            empty={<EmptyState title="No doctors found" />}
            columns={[
              {
                header: "Doctor",
                render: (d) => (<><strong>{d.full_name}</strong><small>{d.email}</small></>),
              },
              {
                header: "Department",
                render: (d) => (<>{d.department_name}<small>{d.specialization || "—"}</small></>),
              },
              { header: "License", render: (d) => d.license_number },
              { header: "Experience", render: (d) => `${d.experience_years} yrs` },
              { header: "Fee", render: (d) => fmtMoney(d.consultation_fee) },
              {
                header: "",
                className: "actions",
                render: (d) => (
                  <>
                    <button className="btn btn-soft btn-sm" onClick={() => openEdit(d)}>Edit</button>
                    <button className="btn btn-soft-danger btn-sm" onClick={() => setRemoving(d)}>Deactivate</button>
                  </>
                ),
              },
            ]}
          />
        </Async>
      </Card>

      {editing && (
        <Modal
          size="lg"
          title={editing === "new" ? "Add doctor" : `Edit ${editing.full_name}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={busy}>
                {busy ? "Saving…" : "Save doctor"}
              </button>
            </>
          }
        >
          <div className="form-row">
            <Field label="Full name" required><input value={form.full_name} onChange={set("full_name")} /></Field>
            <Field label="Email" required><input type="email" value={form.email} onChange={set("email")} /></Field>
          </div>
          <div className="form-row">
            <Field label="Phone"><input value={form.phone} onChange={set("phone")} /></Field>
            {editing === "new" ? (
              <Field label="Temporary password" required hint="Minimum 8 characters. The doctor can sign in with it.">
                <input type="password" value={form.password} onChange={set("password")} autoComplete="new-password" />
              </Field>
            ) : (
              <Field label="Password" hint="Passwords cannot be changed from here."><input disabled value="••••••••" /></Field>
            )}
          </div>
          <div className="form-row">
            <Field label="Department" required>
              <select value={form.department_id} onChange={set("department_id")}>
                <option value="">Select department</option>
                {(departments.data || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.department_name}</option>
                ))}
              </select>
            </Field>
            <Field label="License number" required><input value={form.license_number} onChange={set("license_number")} /></Field>
          </div>
          <div className="form-row">
            <Field label="Specialization"><input value={form.specialization} onChange={set("specialization")} /></Field>
            <Field label="Qualification"><input value={form.qualification} onChange={set("qualification")} /></Field>
          </div>
          <div className="form-row">
            <Field label="Experience (years)"><input type="number" min="0" value={form.experience_years} onChange={set("experience_years")} /></Field>
            <Field label="Consultation fee (₹)"><input type="number" min="0" step="0.01" value={form.consultation_fee} onChange={set("consultation_fee")} /></Field>
          </div>
          <Field label="Bio"><textarea value={form.bio} onChange={set("bio")} /></Field>
          <FormError message={error} />
        </Modal>
      )}

      {removing && (
        <ConfirmDialog
          title="Deactivate doctor?"
          message={`${removing.full_name} will be hidden from booking and will not be able to sign in. Existing records are kept.`}
          confirmLabel="Deactivate"
          danger
          busy={busy}
          onConfirm={deactivate}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  );
}
