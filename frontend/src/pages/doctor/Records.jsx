import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import useDoctorData from "../../hooks/useDoctorData";
import { Async, Card, EmptyState, PageHeader, SearchBox, Table } from "../../components/ui";
import { RecordFormModal } from "../../components/DoctorForms";
import { RecordModal } from "../../components/Details";
import { fmtDate } from "../../utils";

export default function Records() {
  const { appointments, records } = useDoctorData();
  const [search, setSearch] = useState("");
  const [view, setView] = useState(null);
  const [form, setForm] = useState(null); // "new" | record

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (records.data || []).filter((r) => !q || [r.patient_name, r.diagnosis].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [records.data, search]);

  return (
    <>
      <PageHeader
        title="Medical Records"
        subtitle="Diagnoses and treatment notes you have written"
        actions={<button className="btn btn-primary" onClick={() => setForm("new")}><Plus size={18} /> New record</button>}
      />

      <Card title="My Records" subtitle={`${rows.length} record${rows.length === 1 ? "" : "s"}`} actions={<SearchBox value={search} onChange={setSearch} placeholder="Patient or diagnosis…" />} flush>
        <Async state={records}>
          <Table
            rows={rows}
            empty={<EmptyState title="No records yet" text="Create a record after seeing a patient." />}
            columns={[
              { header: "Date", render: (r) => fmtDate(r.record_date) },
              { header: "Patient", render: (r) => <strong>{r.patient_name}</strong> },
              { header: "Diagnosis", render: (r) => r.diagnosis },
              {
                header: "",
                className: "actions",
                render: (r) => (
                  <>
                    <button className="btn btn-soft btn-sm" onClick={() => setView(r)}>View</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setForm(r)}>Edit</button>
                  </>
                ),
              },
            ]}
          />
        </Async>
      </Card>

      {view && <RecordModal record={view} onClose={() => setView(null)} />}

      {form && (
        <RecordFormModal
          record={form === "new" ? undefined : form}
          appointments={appointments.data || []}
          records={records.data || []}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            records.reload();
          }}
        />
      )}
    </>
  );
}
