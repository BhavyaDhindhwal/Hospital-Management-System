import { useState } from "react";
import { Plus } from "lucide-react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import {
  Async, Card, ConfirmDialog, EmptyState, Field, FormError, Modal, PageHeader, Table,
} from "../../components/ui";

const EMPTY = { department_name: "", location: "", description: "" };

export default function Departments() {
  const toast = useToast();
  const list = useLoad(() => api.get("/departments").then((r) => r.data.departments), []);

  const [editing, setEditing] = useState(null); // null | "new" | department
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  const openNew = () => {
    setForm(EMPTY);
    setError("");
    setEditing("new");
  };

  const openEdit = (d) => {
    setForm({
      department_name: d.department_name,
      location: d.location || "",
      description: d.description || "",
    });
    setError("");
    setEditing(d);
  };

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const save = async () => {
    if (!form.department_name.trim()) {
      setError("Department name is required.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      if (editing === "new") {
        await api.post("/departments", form);
        toast.success("Department created");
      } else {
        await api.put(`/departments/${editing.id}`, form);
        toast.success("Department updated");
      }
      setEditing(null);
      list.reload();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);

    try {
      await api.delete(`/departments/${removing.id}`);
      toast.success("Department deleted");
      setRemoving(null);
      list.reload();
    } catch (err) {
      toast.error(errMsg(err));
      setRemoving(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Departments"
        subtitle="Organise the hospital into specialities"
        actions={
          <button className="btn btn-primary" onClick={openNew}>
            <Plus size={18} /> Add department
          </button>
        }
      />

      <Card title="All Departments" subtitle={`${(list.data || []).length} departments`} flush>
        <Async state={list}>
          <Table
            rows={list.data || []}
            empty={<EmptyState title="No departments yet" text="Add the first department to get started." />}
            columns={[
              { header: "Department", render: (d) => <strong>{d.department_name}</strong> },
              { header: "Location", render: (d) => d.location || "—" },
              { header: "Description", render: (d) => d.description || "—" },
              {
                header: "",
                className: "actions",
                render: (d) => (
                  <>
                    <button className="btn btn-soft btn-sm" onClick={() => openEdit(d)}>Edit</button>
                    <button className="btn btn-soft-danger btn-sm" onClick={() => setRemoving(d)}>Delete</button>
                  </>
                ),
              },
            ]}
          />
        </Async>
      </Card>

      {editing && (
        <Modal
          title={editing === "new" ? "Add department" : "Edit department"}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </button>
            </>
          }
        >
          <Field label="Department name" required>
            <input value={form.department_name} onChange={set("department_name")} autoFocus />
          </Field>
          <Field label="Location">
            <input value={form.location} onChange={set("location")} placeholder="e.g. Block A, Floor 2" />
          </Field>
          <Field label="Description">
            <textarea value={form.description} onChange={set("description")} />
          </Field>
          <FormError message={error} />
        </Modal>
      )}

      {removing && (
        <ConfirmDialog
          title="Delete department?"
          message={`“${removing.department_name}” will be removed. This is not possible while doctors are linked to it.`}
          confirmLabel="Delete"
          danger
          busy={busy}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  );
}
