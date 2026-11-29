import { useState } from "react";
import api from "../../api";
import useLoad from "../../hooks/useLoad";
import { Async, Card, EmptyState, PageHeader, Table } from "../../components/ui";
import { RecordModal } from "../../components/Details";
import { fmtDate } from "../../utils";

export default function Records() {
  const list = useLoad(() => api.get("/medical-records/my-records").then((r) => r.data.records), []);
  const [view, setView] = useState(null);

  return (
    <>
      <PageHeader title="Medical Records" subtitle="Diagnoses and treatments from your doctors" />

      <Card flush>
        <Async state={list}>
          <Table
            rows={list.data || []}
            empty={<EmptyState title="No medical records yet" text="Records appear here after your consultations." />}
            columns={[
              { header: "Date", render: (r) => fmtDate(r.record_date) },
              { header: "Doctor", render: (r) => (<><strong>{r.doctor_name}</strong><small>{r.specialization}</small></>) },
              { header: "Diagnosis", render: (r) => r.diagnosis },
              { header: "", className: "actions", render: (r) => <button className="btn btn-soft btn-sm" onClick={() => setView(r)}>View</button> },
            ]}
          />
        </Async>
      </Card>

      {view && <RecordModal record={view} onClose={() => setView(null)} />}
    </>
  );
}
