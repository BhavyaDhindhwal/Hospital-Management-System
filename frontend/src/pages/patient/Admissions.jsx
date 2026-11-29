import api from "../../api";
import useLoad from "../../hooks/useLoad";
import { Async, Badge, Card, EmptyState, PageHeader, Table } from "../../components/ui";
import { fmtDateTime, fmtMoney, titleCase } from "../../utils";

export default function Admissions() {
  const list = useLoad(() => api.get("/admissions/my-records").then((r) => r.data.admissions), []);

  return (
    <>
      <PageHeader title="Admissions" subtitle="Your hospital stays" />

      <Card flush>
        <Async state={list}>
          <Table
            rows={list.data || []}
            empty={<EmptyState title="No admissions" text="You have not been admitted to the hospital." />}
            columns={[
              { header: "Room", render: (a) => (<><strong>{a.room_number}</strong><small>{titleCase(a.room_type)} · {fmtMoney(a.daily_charge)}/day</small></>) },
              { header: "Admitted", render: (a) => fmtDateTime(a.admitted_on) },
              { header: "Discharged", render: (a) => (a.discharged_on ? fmtDateTime(a.discharged_on) : "—") },
              { header: "Reason", render: (a) => a.admission_reason || "—" },
              { header: "Status", render: (a) => <Badge status={a.status} /> },
            ]}
          />
        </Async>
      </Card>
    </>
  );
}
