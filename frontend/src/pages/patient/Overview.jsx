import { Link } from "react-router-dom";
import { CalendarCheck, CalendarPlus, ClipboardList, HeartPulse, Pill, Receipt } from "lucide-react";
import api from "../../api";
import useLoad from "../../hooks/useLoad";
import { useAuth } from "../../context/AuthContext";
import { Async, Badge, Card, EmptyState, PageHeader, StatCard, Table } from "../../components/ui";
import { fmtDate, fmtMoney, fmtTime, todayStr } from "../../utils";

export default function Overview() {
  const { user } = useAuth();
  const appts = useLoad(() => api.get("/appointments/my-appointments").then((r) => r.data.appointments), []);
  const records = useLoad(() => api.get("/medical-records/my-records").then((r) => r.data.records), []);
  const rx = useLoad(() => api.get("/prescriptions/my-records").then((r) => r.data.prescriptions), []);
  const bills = useLoad(() => api.get("/billing/my-bills").then((r) => r.data.bills), []);

  const today = todayStr();
  const upcoming = (appts.data || [])
    .filter((a) => a.appointment_date >= today && (a.status === "pending" || a.status === "confirmed"))
    .sort((a, b) => `${a.appointment_date} ${a.appointment_time}`.localeCompare(`${b.appointment_date} ${b.appointment_time}`));
  const unpaid = (bills.data || []).filter((b) => b.status === "pending" || b.status === "partial");
  const unpaidTotal = unpaid.reduce((s, b) => s + Number(b.total_amount), 0);

  return (
    <>
      <PageHeader title="Overview" subtitle="Your health at a glance" />

      <div className="banner">
        <div>
          <span className="eyebrow">PATIENT PORTAL</span>
          <h2>Hello, {user.full_name}</h2>
          <p>
            {upcoming[0]
              ? `Your next appointment is on ${fmtDate(upcoming[0].appointment_date)} at ${fmtTime(upcoming[0].appointment_time)} with ${upcoming[0].doctor_name}.`
              : "You have no upcoming appointments. Book one whenever you need."}
          </p>
        </div>
        <HeartPulse className="banner-icon" size={72} />
      </div>

      <div className="grid grid-stats">
        <StatCard label="Upcoming visits" value={upcoming.length} icon={CalendarCheck} tone="blue" />
        <StatCard label="Medical records" value={(records.data || []).length} icon={ClipboardList} tone="purple" />
        <StatCard label="Prescriptions" value={(rx.data || []).length} icon={Pill} tone="green" />
        <StatCard label="Bills awaiting payment" value={unpaid.length} icon={Receipt} tone={unpaid.length ? "orange" : "green"} hint={unpaid.length ? `${fmtMoney(unpaidTotal)} billed` : "All settled"} />
      </div>

      <div className="grid grid-2">
        <Card title="Upcoming appointments" flush actions={<Link to="/patient/appointments" className="btn btn-soft btn-sm">View all</Link>}>
          <Async state={appts}>
            <Table
              rows={upcoming.slice(0, 5)}
              empty={<EmptyState title="No upcoming appointments" action={<Link to="/patient/book" className="btn btn-primary btn-sm">Book now</Link>} />}
              columns={[
                { header: "Doctor", render: (a) => (<><strong>{a.doctor_name}</strong><small>{a.department_name}</small></>) },
                { header: "When", render: (a) => (<>{fmtDate(a.appointment_date)}<small>{fmtTime(a.appointment_time)}</small></>) },
                { header: "Status", render: (a) => <Badge status={a.status} /> },
              ]}
            />
          </Async>
        </Card>

        <Card title="Quick actions">
          <Link to="/patient/book" className="quick">
            <span className="stat-icon tone-blue"><CalendarPlus size={19} /></span>
            <span><strong>Book appointment</strong><small>Choose a doctor and time</small></span>
          </Link>
          <Link to="/patient/prescriptions" className="quick">
            <span className="stat-icon tone-green"><Pill size={19} /></span>
            <span><strong>My prescriptions</strong><small>View and print</small></span>
          </Link>
          <Link to="/patient/bills" className="quick">
            <span className="stat-icon tone-orange"><Receipt size={19} /></span>
            <span><strong>My bills</strong><small>Invoices and payments</small></span>
          </Link>
        </Card>
      </div>
    </>
  );
}
