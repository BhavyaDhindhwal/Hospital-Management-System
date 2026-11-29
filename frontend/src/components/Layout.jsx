import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BedDouble,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Receipt,
  Stethoscope,
  UserCircle,
  Users,
  X,
  ClipboardList,
  Package,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { initials, titleCase } from "../utils";
import { Loading } from "./ui";

const NAV = {
  admin: [
    { to: "", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "patients", label: "Patients", icon: Users },
    { to: "doctors", label: "Doctors", icon: Stethoscope },
    { to: "departments", label: "Departments", icon: Building2 },
    { to: "appointments", label: "Appointments", icon: CalendarDays },
    { to: "records", label: "Medical Records", icon: FileText },
    { to: "prescriptions", label: "Prescriptions", icon: Pill },
    { to: "billing", label: "Billing", icon: Receipt },
    { to: "admissions", label: "Admissions & Rooms", icon: BedDouble },
    { to: "pharmacy", label: "Pharmacy", icon: Package },
  ],
  doctor: [
    { to: "", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "appointments", label: "Appointments", icon: CalendarDays },
    { to: "records", label: "Medical Records", icon: FileText },
    { to: "prescriptions", label: "Prescriptions", icon: Pill },
  ],
  patient: [
    { to: "", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "book", label: "Book Appointment", icon: CalendarPlus },
    { to: "appointments", label: "My Appointments", icon: CalendarCheck },
    { to: "records", label: "Medical Records", icon: ClipboardList },
    { to: "prescriptions", label: "Prescriptions", icon: Pill },
    { to: "bills", label: "Bills", icon: Receipt },
    { to: "admissions", label: "Admissions", icon: BedDouble },
    { to: "profile", label: "My Profile", icon: UserCircle },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const role = user.role;
  const items = NAV[role] || [];

  // Close the mobile drawer after navigating
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <div className="shell">
      <div className="mobile-bar">
        <button type="button" className="icon-btn" aria-label="Open menu" onClick={() => setOpen(true)}>
          <Menu size={22} />
        </button>
        <div className="mobile-brand">
          <HeartPulse size={20} /> CarePoint
        </div>
      </div>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <aside className={open ? "sidebar open" : "sidebar"}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <HeartPulse size={24} />
          </div>
          <div>
            <h2>CarePoint</h2>
            <span>{titleCase(role)} Portal</span>
          </div>
          <button
            type="button"
            className="icon-btn drawer-close"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-label">MENU</div>

        <nav className="sidebar-nav">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={label}
              to={`/${role}${to ? `/${to}` : ""}`}
              end={end}
              className={({ isActive }) => (isActive ? "nav-item active" : "nav-item")}
            >
              <Icon size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{initials(user.full_name)}</div>
            <div className="user-meta">
              <strong>{user.full_name}</strong>
              <span>{user.email}</span>
            </div>
          </div>

          <button type="button" className="nav-item logout" onClick={logout}>
            <LogOut size={19} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="main-inner">
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
