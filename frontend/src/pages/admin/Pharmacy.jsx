import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import useDebounce from "../../hooks/useDebounce";
import { useToast } from "../../context/ToastContext";
import { Async, Badge, Card, ConfirmDialog, EmptyState, Field, FormError, Modal, PageHeader, SearchBox, StatCard, Table } from "../../components/ui";
import { fmtDate, fmtMoney, todayStr } from "../../utils";
import { AlertTriangle, CalendarX, Package } from "lucide-react";

const LOW = 10;
const EMPTY = { medicine_name: "", manufacturer: "", category: "", batch_number: "", expiry_date: "", stock_quantity: "0", unit_price: "" };

export default function Pharmacy() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const debounced = useDebounce(search);

  const list = useLoad(
    () => api.get("/medicines", { params: { search: debounced || undefined, category: category || undefined } }).then((r) => r.data.medicines),
    [debounced, category]
  );
  // Used only to fill the category dropdown
  const everything = useLoad(() => api.get("/medicines").then((r) => r.data.medicines), []);

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  const medicines = list.data || [];
  const categories = useMemo(
    () => [...new Set((everything.data || []).map((m) => m.category).filter(Boolean))].sort(),
    [everything.data]
  );

  const soon = todayStr(90);
  const today = todayStr();
  const lowCount = (everything.data || []).filter((m) => m.stock_quantity <= LOW).length;
  const expiringCount = (everything.data || []).filter((m) => m.expiry_date && m.expiry_date <= soon).length;

  const refresh = () => {
    list.reload();
    everything.reload();
  };

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const openNew = () => {
    setForm(EMPTY);
    setError("");
    setEditing("new");
  };

  const openEdit = (m) => {
    setForm({
      medicine_name: m.medicine_name, manufacturer: m.manufacturer || "", category: m.category || "",
      batch_number: m.batch_number || "", expiry_date: m.expiry_date || "",
      stock_quantity: String(m.stock_quantity), unit_price: String(m.unit_price),
    });
    setError("");
    setEditing(m);
  };

  const save = async () => {
    if (!form.medicine_name.trim() || form.unit_price === "") return setError("Medicine name and unit price are required.");

    const body = {
      ...form,
      stock_quantity: Number(form.stock_quantity || 0),
      unit_price: Number(form.unit_price),
      expiry_date: form.expiry_date || null,
    };

    setBusy(true);
    setError("");

    try {
      if (editing === "new") {
        await api.post("/medicines", body);
        toast.success("Medicine added");
      } else {
        await api.put(`/medicines/${editing.id}`, body);
        toast.success("Medicine updated");
      }
      setEditing(null);
      refresh();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);

    try {
      await api.delete(`/medicines/${removing.id}`);
      toast.success("Medicine deleted");
      setRemoving(null);
      refresh();
    } catch (err) {
      toast.error(err.response?.status === 500 ? "This medicine is used in prescriptions and cannot be deleted." : errMsg(err));
      setRemoving(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Pharmacy"
        subtitle="Medicine inventory and stock levels"
        actions={<button className="btn btn-primary" onClick={openNew}><Plus size={18} /> Add medicine</button>}
      />

      <div className="grid grid-stats">
        <StatCard label="Medicines" value={(everything.data || []).length} icon={Package} tone="blue" />
        <StatCard label="Low stock" value={lowCount} icon={AlertTriangle} tone={lowCount ? "orange" : "green"} hint={`${LOW} units or fewer`} />
        <StatCard label="Expiring ≤ 90 days" value={expiringCount} icon={CalendarX} tone={expiringCount ? "red" : "green"} />
      </div>

      <Card
        title="Inventory"
        subtitle={`${medicines.length} item${medicines.length === 1 ? "" : "s"}`}
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Search medicines…" />}
        flush
      >
        <div className="toolbar">
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <Async state={list}>
          <Table
            rows={medicines}
            empty={<EmptyState title="No medicines found" />}
            columns={[
              { header: "Medicine", render: (m) => (<><strong>{m.medicine_name}</strong><small>{m.manufacturer || "—"}</small></>) },
              { header: "Category", render: (m) => m.category || "—" },
              { header: "Batch", render: (m) => m.batch_number || "—" },
              {
                header: "Expiry",
                render: (m) =>
                  !m.expiry_date ? "—" : m.expiry_date < today ? (
                    <Badge status="cancelled">Expired {fmtDate(m.expiry_date)}</Badge>
                  ) : m.expiry_date <= soon ? (
                    <Badge status="pending">{fmtDate(m.expiry_date)}</Badge>
                  ) : fmtDate(m.expiry_date),
              },
              {
                header: "Stock",
                render: (m) => (
                  <Badge status={m.stock_quantity === 0 ? "cancelled" : m.stock_quantity <= LOW ? "pending" : "completed"}>
                    {m.stock_quantity}
                  </Badge>
                ),
              },
              { header: "Price", className: "num", render: (m) => fmtMoney(m.unit_price) },
              {
                header: "",
                className: "actions",
                render: (m) => (
                  <>
                    <button className="btn btn-soft btn-sm" onClick={() => openEdit(m)}>Edit</button>
                    <button className="btn btn-soft-danger btn-sm" onClick={() => setRemoving(m)}>Delete</button>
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
          title={editing === "new" ? "Add medicine" : `Edit ${editing.medicine_name}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
            </>
          }
        >
          <div className="form-row">
            <Field label="Medicine name" required><input value={form.medicine_name} onChange={set("medicine_name")} /></Field>
            <Field label="Manufacturer"><input value={form.manufacturer} onChange={set("manufacturer")} /></Field>
          </div>
          <div className="form-row">
            <Field label="Category"><input list="med-categories" value={form.category} onChange={set("category")} /></Field>
            <Field label="Batch number"><input value={form.batch_number} onChange={set("batch_number")} /></Field>
          </div>
          <datalist id="med-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <div className="form-row-3">
            <Field label="Expiry date"><input type="date" value={form.expiry_date} onChange={set("expiry_date")} /></Field>
            <Field label="Stock quantity"><input type="number" min="0" step="1" value={form.stock_quantity} onChange={set("stock_quantity")} /></Field>
            <Field label="Unit price (₹)" required><input type="number" min="0" step="0.01" value={form.unit_price} onChange={set("unit_price")} /></Field>
          </div>
          <FormError message={error} />
        </Modal>
      )}

      {removing && (
        <ConfirmDialog
          title="Delete medicine?"
          message={`“${removing.medicine_name}” will be removed from the inventory.`}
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
