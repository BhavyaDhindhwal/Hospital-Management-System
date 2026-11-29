import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import useDoctorData from "../../hooks/useDoctorData";
import { Async, Card, EmptyState, PageHeader, SearchBox, Table } from "../../components/ui";
import { PrescriptionFormModal } from "../../components/DoctorForms";
import { PrescriptionModal } from "../../components/Details";
import { fmtDate } from "../../utils";

export default function Prescriptions() {
  const { appointments, prescriptions } = useDoctorData();
  const [search, setSearch] = useState("");
  const [viewId, setViewId] = useState(null);
  const [creating, setCreating] = useState(false);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (prescriptions.data || []).filter((p) => !q || String(p.patient_name || "").toLowerCase().includes(q));
  }, [prescriptions.data, search]);

  return (
    <>
      <PageHeader
        title="Prescriptions"
        subtitle="Medicines you have prescribed"
        actions={<button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={18} /> New prescription</button>}
      />

      <Card title="My Prescriptions" subtitle={`${rows.length} prescription${rows.length === 1 ? "" : "s"}`} actions={<SearchBox value={search} onChange={setSearch} placeholder="Patient…" />} flush>
        <Async state={prescriptions}>
          <Table
            rows={rows}
            empty={<EmptyState title="No prescriptions yet" />}
            columns={[
              { header: "#", render: (p) => p.id },
              { header: "Date", render: (p) => fmtDate(p.prescription_date) },
              { header: "Patient", render: (p) => <strong>{p.patient_name}</strong> },
              { header: "Instructions", render: (p) => p.instructions || "—" },
              { header: "", className: "actions", render: (p) => <button className="btn btn-soft btn-sm" onClick={() => setViewId(p.id)}>View</button> },
            ]}
          />
        </Async>
      </Card>

      {viewId && <PrescriptionModal id={viewId} onClose={() => setViewId(null)} />}

      {creating && (
        <PrescriptionFormModal
          appointments={appointments.data || []}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            prescriptions.reload();
          }}
        />
      )}
    </>
  );
}
