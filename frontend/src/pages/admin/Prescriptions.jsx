import { useMemo, useState } from "react";
import api from "../../api";
import useLoad from "../../hooks/useLoad";
import { Async, Card, EmptyState, PageHeader, SearchBox, Table } from "../../components/ui";
import { PrescriptionModal } from "../../components/Details";
import { fmtDate } from "../../utils";

export default function Prescriptions() {
  const list = useLoad(() => api.get("/prescriptions").then((r) => r.data.prescriptions), []);
  const [search, setSearch] = useState("");
  const [viewId, setViewId] = useState(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list.data || []).filter(
      (p) => !q || [p.patient_name, p.doctor_name, String(p.id)].some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [list.data, search]);

  return (
    <>
      <PageHeader title="Prescriptions" subtitle="Medicines prescribed across the hospital" />

      <Card
        title="All Prescriptions"
        subtitle={`${rows.length} prescription${rows.length === 1 ? "" : "s"}`}
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Patient, doctor, ID…" />}
        flush
      >
        <Async state={list}>
          <Table
            rows={rows}
            empty={<EmptyState title="No prescriptions yet" />}
            columns={[
              { header: "#", render: (p) => p.id },
              { header: "Date", render: (p) => fmtDate(p.prescription_date) },
              { header: "Patient", render: (p) => <strong>{p.patient_name}</strong> },
              { header: "Doctor", render: (p) => p.doctor_name },
              { header: "Medicines", render: (p) => `${p.item_count} item${Number(p.item_count) === 1 ? "" : "s"}` },
              {
                header: "",
                className: "actions",
                render: (p) => <button className="btn btn-soft btn-sm" onClick={() => setViewId(p.id)}>View</button>,
              },
            ]}
          />
        </Async>
      </Card>

      {viewId && <PrescriptionModal id={viewId} onClose={() => setViewId(null)} />}
    </>
  );
}
