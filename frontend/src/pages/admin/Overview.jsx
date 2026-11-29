import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BedDouble,
  CalendarDays,
  IndianRupee,
  Receipt,
  Stethoscope,
  Users,
} from "lucide-react";
import api from "../../api";
import useLoad from "../../hooks/useLoad";
import { useAuth } from "../../context/AuthContext";
import { Async, Badge, Card, EmptyState, PageHeader, StatCard, Table } from "../../components/ui";
import { fmtDate, fmtMoney, fmtTime } from "../../utils";

export default function Overview() {
  const { user } = useAuth();

  const stats = useLoad(() => api.get("/dashboard/stats").then((r) => r.data.data), []);
  const lowStock = useLoad(() => api.get("/medicines/low-stock").then((r) => r.data.medicines), []);
  const rooms = useLoad(() => api.get("/admissions/rooms").then((r) => r.data.rooms), []);

  const s = stats.data?.stats;
  const recent = stats.data?.recentAppointments || [];
  const roomList = rooms.data || [];
  const available = roomList.filter((r) => r.status === "available").length;
  const occupied = roomList.filter((r) => r.status === "occupied").length;

  return (
    <>
      <PageHeader title="Overview" subtitle="CarePoint Hospital Management System" />

      <div className="banner">
        <div>
          <span className="eyebrow">ADMINISTRATOR OVERVIEW</span>
          <h2>Welcome back, {user.full_name}</h2>
          <p>Here is what’s happening at your hospital today.</p>
        </div>
        <Stethoscope className="banner-icon" size={72} />
      </div>

      <Async state={stats}>
        <div className="grid grid-stats">
          <StatCard label="Total Patients" value={s?.totalPatients ?? "—"} icon={Users} tone="blue" />
          <StatCard label="Total Doctors" value={s?.totalDoctors ?? "—"} icon={Stethoscope} tone="green" />
          <StatCard label="Appointments" value={s?.totalAppointments ?? "—"} icon={CalendarDays} tone="purple" />
          <StatCard
            label="Revenue Collected"
            value={fmtMoney(s?.totalRevenue)}
            icon={IndianRupee}
            tone="orange"
            hint="Completed payments"
          />
        </div>

        <div className="grid grid-2" style={{ marginBottom: 20 }}>
          <Card
            title="Recent Appointments"
            subtitle="Latest scheduled patient visits"
            flush
            actions={
              <Link to="/admin/appointments" className="btn btn-soft btn-sm">
                View all
              </Link>
            }
          >
            <Table
              rows={recent}
              empty={<EmptyState title="No appointments yet" />}
              columns={[
                { header: "Patient", render: (a) => <strong>{a.patient_name}</strong> },
                { header: "Doctor", render: (a) => a.doctor_name },
                {
                  header: "When",
                  render: (a) => (
                    <>
                      {fmtDate(a.appointment_date)}
                      <small>{fmtTime(a.appointment_time)}</small>
                    </>
                  ),
                },
                { header: "Status", render: (a) => <Badge status={a.status} /> },
              ]}
            />
          </Card>

          <Card title="Quick Actions" subtitle="Frequently used modules">
            <Link to="/admin/patients" className="quick">
              <span className="stat-icon tone-blue"><Users size={19} /></span>
              <span><strong>Manage Patients</strong><small>Search and review patients</small></span>
            </Link>
            <Link to="/admin/doctors" className="quick">
              <span className="stat-icon tone-green"><Stethoscope size={19} /></span>
              <span><strong>Manage Doctors</strong><small>Add or update doctors</small></span>
            </Link>
            <Link to="/admin/billing" className="quick">
              <span className="stat-icon tone-orange"><Receipt size={19} /></span>
              <span><strong>Billing &amp; Payments</strong><small>Create bills, record payments</small></span>
            </Link>
            <Link to="/admin/admissions" className="quick">
              <span className="stat-icon tone-purple"><BedDouble size={19} /></span>
              <span><strong>Admissions</strong><small>Admit and discharge patients</small></span>
            </Link>
          </Card>
        </div>
      </Async>

      <div className="grid grid-equal">
        <Card
          title="Low Stock Medicines"
          subtitle="10 units or fewer remaining"
          actions={
            <Link to="/admin/pharmacy" className="btn btn-soft btn-sm">
              Open pharmacy
            </Link>
          }
          flush
        >
          <Async state={lowStock}>
            {(lowStock.data || []).length === 0 ? (
              <EmptyState title="Stock levels look good" text="No medicine is running low." />
            ) : (
              <div className="list">
                {lowStock.data.map((m) => (
                  <div className="list-row" key={m.id}>
                    <div>
                      <strong>{m.medicine_name}</strong>
                      <small>{m.manufacturer || "—"}</small>
                    </div>
                    <Badge status={m.stock_quantity === 0 ? "cancelled" : "pending"}>
                      <AlertTriangle size={12} style={{ verticalAlign: -1, marginRight: 4 }} />
                      {m.stock_quantity} left
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Async>
        </Card>

        <Card title="Room Availability" subtitle="Live bed status">
          <Async state={rooms}>
            <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
              <div className="note-box" style={{ textAlign: "center" }}>
                <strong style={{ fontSize: 26, color: "var(--success)" }}>{available}</strong>
                <br /><small>Available</small>
              </div>
              <div className="note-box" style={{ textAlign: "center" }}>
                <strong style={{ fontSize: 26, color: "var(--primary)" }}>{occupied}</strong>
                <br /><small>Occupied</small>
              </div>
              <div className="note-box" style={{ textAlign: "center" }}>
                <strong style={{ fontSize: 26, color: "var(--warn)" }}>
                  {roomList.length - available - occupied}
                </strong>
                <br /><small>Maintenance</small>
              </div>
            </div>
            <div className="progress" style={{ marginTop: 18 }}>
              <div style={{ width: `${roomList.length ? (occupied / roomList.length) * 100 : 0}%`, background: "var(--primary)" }} />
            </div>
            <p style={{ marginTop: 8, fontSize: 13, color: "var(--muted)" }}>
              {roomList.length ? Math.round((occupied / roomList.length) * 100) : 0}% occupancy across {roomList.length} rooms
            </p>
          </Async>
        </Card>
      </div>
    </>
  );
}
