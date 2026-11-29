import { useState } from "react";
import { Link } from "react-router-dom";
import api, { errMsg } from "../../api";
import useLoad from "../../hooks/useLoad";
import { useToast } from "../../context/ToastContext";
import { Async, Badge, Card, ConfirmDialog, EmptyState, PageHeader, Table, Tabs } from "../../components/ui";
import RescheduleModal from "../../components/RescheduleModal";
import { fmtDate, fmtMoney, fmtTime, todayStr } from "../../utils";

export default function Appointments() {
  const toast = useToast();
  const list = useLoad(() => api.get("/appointments/my-appointments").then((r) => r.data.appointments), []);
  const [tab, setTab] = useState("upcoming");
  const [reschedule, setReschedule] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const all = list.data || [];
  const today = todayStr();
  const isUpcoming = (a) => a.appointment_date >= today && (a.status === "pending" || a.status === "confirmed");
  const rows = all.filter((a) => (tab === "upcoming" ? isUpcoming(a) : !isUpcoming(a)));
  rows.sort((a, b) => {
    const d = `${a.appointment_date} ${a.appointment_time}`.localeCompare(`${b.appointment_date} ${b.appointment_time}`);
    return tab === "upcoming" ? d : -d;
  });

  const cancel = async () => {
    setBusy(true);

    try {
      await api.patch(`/appointments/${cancelling.id}/cancel`);
      toast.success("Appointment cancelled");
      setCancelling(null);
      list.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="My Appointments"
        subtitle="Your upcoming and past visits"
        actions={<Link to="/patient/book" className="btn btn-primary">Book appointment</Link>}
      />

      <Card flush>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "upcoming", label: "Upcoming", count: all.filter(isUpcoming).length },
            { value: "past", label: "Past & cancelled", count: all.filter((a) => !isUpcoming(a)).length },
          ]}
        />
        <div style={{ height: 8 }} />
        <Async state={list}>
          <Table
            rows={rows}
            empty={<EmptyState title={tab === "upcoming" ? "No upcoming appointments" : "No past appointments"} />}
            columns={[
              { header: "Doctor", render: (a) => (<><strong>{a.doctor_name}</strong><small>{a.department_name}</small></>) },
              { header: "When", render: (a) => (<>{fmtDate(a.appointment_date)}<small>{fmtTime(a.appointment_time)}</small></>) },
              { header: "Reason", render: (a) => a.reason || "—" },
              { header: "Fee", className: "num", render: (a) => fmtMoney(a.consultation_fee) },
              { header: "Status", render: (a) => <Badge status={a.status} /> },
              {
                header: "",
                className: "actions",
                render: (a) =>
                  isUpcoming(a) ? (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => setReschedule(a)}>Reschedule</button>
                      <button className="btn btn-soft-danger btn-sm" onClick={() => setCancelling(a)}>Cancel</button>
                    </>
                  ) : null,
              },
            ]}
          />
        </Async>
      </Card>

      {reschedule && (
        <RescheduleModal appointment={reschedule} onClose={() => setReschedule(null)} onDone={() => { setReschedule(null); list.reload(); }} />
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel this appointment?"
          message={`Your visit with ${cancelling.doctor_name} on ${fmtDate(cancelling.appointment_date)} at ${fmtTime(cancelling.appointment_time)} will be cancelled.`}
          confirmLabel="Yes, cancel"
          danger
          busy={busy}
          onConfirm={cancel}
          onCancel={() => setCancelling(null)}
        />
      )}
    </>
  );
}
