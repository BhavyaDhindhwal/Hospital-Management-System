import { useMemo, useState } from "react";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import { Async, Badge, Card, ConfirmDialog, EmptyState, PageHeader, SearchBox, Table, Tabs } from "../../components/ui";
import RescheduleModal from "../../components/RescheduleModal";
import { fmtDate, fmtTime } from "../../utils";

const STATUSES = ["pending", "confirmed", "completed", "cancelled"];

export default function Appointments() {
  const toast = useToast();
  const list = useLoad(() => api.get("/appointments").then((r) => r.data.appointments), []);

  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [reschedule, setReschedule] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const all = list.data || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (a) =>
        (tab === "all" || a.status === tab) &&
        (!q || [a.patient_name, a.doctor_name, a.department_name, a.reason, String(a.id)]
          .some((v) => String(v || "").toLowerCase().includes(q)))
    );
  }, [all, tab, search]);

  const setStatus = async (appointment, status) => {
    setBusyId(appointment.id);

    try {
      await api.patch(`/appointments/${appointment.id}/status`, { status });
      toast.success(`Appointment marked ${status}`);
      list.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async () => {
    setBusyId(cancelling.id);

    try {
      await api.patch(`/appointments/${cancelling.id}/cancel`);
      toast.success("Appointment cancelled");
      setCancelling(null);
      list.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyId(null);
    }
  };

  const tabs = [
    { value: "all", label: "All", count: all.length },
    ...STATUSES.map((s) => ({
      value: s,
      label: s[0].toUpperCase() + s.slice(1),
      count: all.filter((a) => a.status === s).length,
    })),
  ];

  return (
    <>
      <PageHeader title="Appointments" subtitle="Review and manage every scheduled visit" />

      <Card
        title="All Appointments"
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Patient, doctor, reason…" />}
        flush
      >
        <Tabs tabs={tabs} value={tab} onChange={setTab} />

        <Async state={list}>
          <Table
            rows={filtered}
            empty={<EmptyState title="No appointments found" text="Nothing matches this filter." />}
            columns={[
              { header: "#", render: (a) => a.id },
              {
                header: "Patient",
                render: (a) => (<><strong>{a.patient_name}</strong><small>{a.patient_email}</small></>),
              },
              {
                header: "Doctor",
                render: (a) => (<>{a.doctor_name}<small>{a.department_name}</small></>),
              },
              {
                header: "When",
                render: (a) => (<>{fmtDate(a.appointment_date)}<small>{fmtTime(a.appointment_time)}</small></>),
              },
              { header: "Reason", render: (a) => a.reason || "—" },
              { header: "Status", render: (a) => <Badge status={a.status} /> },
              {
                header: "",
                className: "actions",
                render: (a) => {
                  const open = a.status === "pending" || a.status === "confirmed";
                  if (!open) return <span style={{ color: "var(--faint)" }}>—</span>;

                  return (
                    <>
                      {a.status === "pending" && (
                        <button className="btn btn-soft btn-sm" disabled={busyId === a.id} onClick={() => setStatus(a, "confirmed")}>
                          Confirm
                        </button>
                      )}
                      {a.status === "confirmed" && (
                        <button className="btn btn-soft-success btn-sm" disabled={busyId === a.id} onClick={() => setStatus(a, "completed")}>
                          Complete
                        </button>
                      )}
                      <button className="btn btn-ghost btn-sm" onClick={() => setReschedule(a)}>Reschedule</button>
                      <button className="btn btn-soft-danger btn-sm" onClick={() => setCancelling(a)}>Cancel</button>
                    </>
                  );
                },
              },
            ]}
          />
        </Async>
      </Card>

      {reschedule && (
        <RescheduleModal
          appointment={reschedule}
          onClose={() => setReschedule(null)}
          onDone={() => {
            setReschedule(null);
            list.reload();
          }}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel appointment?"
          message={`Cancel ${cancelling.patient_name}’s visit with ${cancelling.doctor_name} on ${fmtDate(cancelling.appointment_date)}? This cannot be undone.`}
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
