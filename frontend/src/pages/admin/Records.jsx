import { useMemo, useState } from "react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import { Async, Card, ConfirmDialog, EmptyState, PageHeader, SearchBox, Table } from "../../components/ui";
import { RecordModal } from "../../components/Details";
import { fmtDate } from "../../utils";

export default function Records() {
  const toast = useToast();
  const list = useLoad(() => api.get("/medical-records").then((r) => r.data.records), []);

  const [search, setSearch] = useState("");
  const [view, setView] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list.data || []).filter(
      (r) => !q || [r.patient_name, r.doctor_name, r.diagnosis].some((v) => String(v || "").toLowerCase().includes(q))
    );
  }, [list.data, search]);

  const remove = async () => {
    setBusy(true);

    try {
      await api.delete(`/medical-records/${removing.id}`);
      toast.success("Medical record deleted");
      setRemoving(null);
      list.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Medical Records" subtitle="Diagnoses and treatments written by doctors" />

      <Card
        title="All Records"
        subtitle={`${rows.length} record${rows.length === 1 ? "" : "s"}`}
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Patient, doctor, diagnosis…" />}
        flush
      >
        <Async state={list}>
          <Table
            rows={rows}
            empty={<EmptyState title="No medical records" />}
            columns={[
              { header: "Date", render: (r) => fmtDate(r.record_date) },
              { header: "Patient", render: (r) => <strong>{r.patient_name}</strong> },
              { header: "Doctor", render: (r) => (<>{r.doctor_name}<small>{r.specialization}</small></>) },
              { header: "Diagnosis", render: (r) => r.diagnosis },
              {
                header: "",
                className: "actions",
                render: (r) => (
                  <>
                    <button className="btn btn-soft btn-sm" onClick={() => setView(r)}>View</button>
                    <button className="btn btn-soft-danger btn-sm" onClick={() => setRemoving(r)}>Delete</button>
                  </>
                ),
              },
            ]}
          />
        </Async>
      </Card>

      {view && <RecordModal record={view} onClose={() => setView(null)} />}

      {removing && (
        <ConfirmDialog
          title="Delete medical record?"
          message={`The record for ${removing.patient_name} (“${removing.diagnosis}”) will be permanently deleted.`}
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
