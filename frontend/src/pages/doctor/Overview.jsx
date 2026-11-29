import { Link } from "react-router-dom";
import { CalendarCheck, CalendarClock, FileText, Pill, Stethoscope, Users } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import useDoctorData from "../../hooks/useDoctorData";
import { Async, Badge, Card, EmptyState, PageHeader, StatCard, Table } from "../../components/ui";
import { fmtDate, fmtTime, todayStr } from "../../utils";

export default function Overview() {
  const { user } = useAuth();
  const { appointments, records, prescriptions } = useDoctorData();

  const list = appointments.data || [];
  const today = todayStr();
  const todays = list.filter((a) => a.appointment_date === today && a.status !== "cancelled");
  const pending = list.filter((a) => a.status === "pending");
  const upcoming = list
    .filter((a) => a.appointment_date >= today && (a.status === "pending" || a.status === "confirmed"))
    .sort((a, b) => `${a.appointment_date} ${a.appointment_time}`.localeCompare(`${b.appointment_date} ${b.appointment_time}`))
    .slice(0, 6);
  const patientCount = new Set(list.map((a) => a.patient_id)).size;

  return (
    <>
      <PageHeader title="Overview" subtitle="Your day at a glance" />

      <div className="banner">
        <div>
          <span className="eyebrow">DOCTOR PORTAL</span>
          <h2>Welcome, {user.full_name}</h2>
          <p>
            {todays.length
              ? `You have ${todays.length} appointment${todays.length === 1 ? "" : "s"} scheduled today.`
              : "No appointments are scheduled for today."}
          </p>
        </div>
        <Stethoscope className="banner-icon" size={72} />
      </div>

      <div className="grid grid-stats">
        <StatCard label="Today" value={todays.length} icon={CalendarCheck} tone="blue" hint="Appointments" />
        <StatCard label="Awaiting confirmation" value={pending.length} icon={CalendarClock} tone="orange" />
        <StatCard label="My patients" value={patientCount} icon={Users} tone="green" />
        <StatCard label="Records written" value={(records.data || []).length} icon={FileText} tone="purple" />
        <StatCard label="Prescriptions" value={(prescriptions.data || []).length} icon={Pill} tone="blue" />
      </div>

      <Card
        title="Upcoming appointments"
        flush
        actions={<Link to="/doctor/appointments" className="btn btn-soft btn-sm">Manage all</Link>}
      >
        <Async state={appointments}>
          <Table
            rows={upcoming}
            empty={<EmptyState title="Nothing coming up" text="New bookings will appear here." />}
            columns={[
              { header: "Patient", render: (a) => (<><strong>{a.patient_name}</strong><small>{a.patient_phone || a.patient_email}</small></>) },
              { header: "When", render: (a) => (<>{fmtDate(a.appointment_date)}<small>{fmtTime(a.appointment_time)}</small></>) },
              { header: "Reason", render: (a) => a.reason || "—" },
              { header: "Status", render: (a) => <Badge status={a.status} /> },
            ]}
          />
        </Async>
      </Card>
    </>
  );
}
