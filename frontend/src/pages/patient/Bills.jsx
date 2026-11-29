import { useState } from "react";
import api from "../../api";
import useLoad from "../../hooks/useLoad";
import { Async, Badge, Card, EmptyState, PageHeader, Table } from "../../components/ui";
import { BillModal } from "../../components/Details";
import { fmtDate, fmtMoney } from "../../utils";

export default function Bills() {
  const list = useLoad(() => api.get("/billing/my-bills").then((r) => r.data.bills), []);
  const [viewId, setViewId] = useState(null);

  return (
    <>
      <PageHeader title="My Bills" subtitle="Invoices and payment history" />

      <div className="alert info">
        <div>
          <strong>Paying a bill</strong>
          Payments are recorded by the hospital billing desk. Please settle pending bills at the counter.
        </div>
      </div>

      <Card flush>
        <Async state={list}>
          <Table
            rows={list.data || []}
            empty={<EmptyState title="No bills yet" />}
            columns={[
              { header: "Bill no.", render: (b) => <strong>{b.bill_number}</strong> },
              { header: "Date", render: (b) => fmtDate(b.bill_date) },
              { header: "Total", className: "num", render: (b) => fmtMoney(b.total_amount) },
              { header: "Status", render: (b) => <Badge status={b.status} /> },
              { header: "", className: "actions", render: (b) => <button className="btn btn-soft btn-sm" onClick={() => setViewId(b.id)}>View</button> },
            ]}
          />
        </Async>
      </Card>

      {viewId && <BillModal id={viewId} onClose={() => setViewId(null)} />}
    </>
  );
}
