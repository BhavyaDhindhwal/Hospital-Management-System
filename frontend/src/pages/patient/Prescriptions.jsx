import { useState } from "react";
import api from "../../api";
import useLoad from "../../hooks/useLoad";
import { Async, Card, EmptyState, PageHeader, Table } from "../../components/ui";
import { PrescriptionModal } from "../../components/Details";
import { fmtDate } from "../../utils";

export default function Prescriptions() {
  const list = useLoad(() => api.get("/prescriptions/my-records").then((r) => r.data.prescriptions), []);
  const [viewId, setViewId] = useState(null);

  return (
    <>
      <PageHeader title="Prescriptions" subtitle="Medicines prescribed to you" />

      <Card flush>
        <Async state={list}>
          <Table
            rows={list.data || []}
            empty={<EmptyState title="No prescriptions yet" />}
            columns={[
              { header: "#", render: (p) => p.id },
              { header: "Date", render: (p) => fmtDate(p.prescription_date) },
              { header: "Doctor", render: (p) => <strong>{p.doctor_name}</strong> },
              { header: "Instructions", render: (p) => p.instructions || "—" },
              { header: "", className: "actions", render: (p) => <button className="btn btn-soft btn-sm" onClick={() => setViewId(p.id)}>View</button> },
            ]}
          />
        </Async>
      </Card>

      {viewId && <PrescriptionModal id={viewId} onClose={() => setViewId(null)} />}
    </>
  );
}
