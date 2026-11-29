import { useMemo, useState } from "react";
import api, { errMsg } from "../../api";
import useDoctorData from "../../hooks/useDoctorData";
import { useToast } from "../../context/ToastContext";
import { Async, Badge, Card, ConfirmDialog, EmptyState, PageHeader, SearchBox, Table, Tabs } from "../../components/ui";
import { PrescriptionFormModal, RecordFormModal } from "../../components/DoctorForms";
import { fmtDate, fmtTime, todayStr } from "../../utils";

export default function Appointments() {
  const toast = useToast();
  const { appointments, records, prescriptions } = useDoctorData();

  const [tab, setTab] = useState("today");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [recordFor, setRecordFor] = useState(null);
  const [rxFor, setRxFor] = useState(null);

  const all = appointments.data || [];
  const today = todayStr();

  const filters = {
    today: (a) => a.appointment_date === today && a.status !== "cancelled",
    upcoming: (a) => a.appointment_date >= today && (a.status === "pending" || a.status === "confirmed"),
    pending: (a) => a.status === "pending",
    completed: (a) => a.status === "completed",
    all: () => true,
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter(filters[tab])
      .filter((a) => !q || [a.patient_name, a.reason].some((v) => String(v || "").toLowerCase().includes(q)))
      .sort((a, b) => {
        const diff = `${a.appointment_date} ${a.appointment_time}`.localeCompare(`${b.appointment_date} ${b.appointment_time}`);
        return tab === "upcoming" || tab === "today" ? diff : -diff;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, tab, search]);

  const tabs = Object.keys(filters).map((key) => ({
    value: key,
    label: key[0].toUpperCase() + key.slice(1),
    count: all.filter(filters[key]).length,
  }));

  const setStatus = async (a, status) => {
    setBusyId(a.id);

    try {
      await api.patch(`/appointments/${a.id}/status`, { status });
      toast.success(`Appointment marked ${status}`);
      appointments.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async () => {
    setBusyId(cancelling.id);

    try {
      await api.patch(`/appointments/${cancelling.id}/status`, { status: "cancelled" });
      toast.success("Appointment cancelled");
      setCancelling(null);
      appointments.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader title="Appointments" subtitle="Confirm visits, then write records and prescriptions" />

      <Card title="My Appointments" actions={<SearchBox value={search} onChange={setSearch} placeholder="Patient or reason…" />} flush>
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        <Async state={appointments}>
          <Table
            rows={rows}
            empty={<EmptyState title="No appointments here" text="Nothing matches this view." />}
            columns={[
              { header: "Patient", render: (a) => (<><strong>{a.patient_name}</strong><small>{a.patient_phone || a.patient_email}</small></>) },
              { header: "When", render: (a) => (<>{fmtDate(a.appointment_date)}<small>{fmtTime(a.appointment_time)}</small></>) },
              { header: "Reason", render: (a) => a.reason || "—" },
              { header: "Status", render: (a) => <Badge status={a.status} /> },
              {
                header: "",
                className: "actions",
                render: (a) => (
                  <>
                    {a.status === "pending" && (
                      <button className="btn btn-soft btn-sm" disabled={busyId === a.id} onClick={() => setStatus(a, "confirmed")}>Confirm</button>
                    )}
                    {a.status === "confirmed" && (
                      <button className="btn btn-soft-success btn-sm" disabled={busyId === a.id} onClick={() => setStatus(a, "completed")}>Complete</button>
                    )}
                    {(a.status === "confirmed" || a.status === "completed") && (
                      <>
                        <button className="btn btn-ghost btn-sm" onClick={() => setRecordFor(a)}>Record</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setRxFor(a)}>Prescribe</button>
                      </>
                    )}
                    {(a.status === "pending" || a.status === "confirmed") && (
                      <button className="btn btn-soft-danger btn-sm" onClick={() => setCancelling(a)}>Cancel</button>
                    )}
                  </>
                ),
              },
            ]}
          />
        </Async>
      </Card>

      {recordFor && (
        <RecordFormModal
          preset={{ patient_id: recordFor.patient_id, appointment_id: recordFor.id }}
          appointments={all}
          records={records.data || []}
          onClose={() => setRecordFor(null)}
          onSaved={() => {
            setRecordFor(null);
            records.reload();
          }}
        />
      )}

      {rxFor && (
        <PrescriptionFormModal
          preset={{ patient_id: rxFor.patient_id, appointment_id: rxFor.id }}
          appointments={all}
          onClose={() => setRxFor(null)}
          onSaved={() => {
            setRxFor(null);
            prescriptions.reload();
          }}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel appointment?"
          message={`Cancel ${cancelling.patient_name}’s appointment on ${fmtDate(cancelling.appointment_date)}?`}
          confirmLabel="Cancel appointment"
          danger
          busy={busyId === cancelling.id}
          onConfirm={cancel}
          onCancel={() => setCancelling(null)}
        />
      )}
    </>
  );
}
