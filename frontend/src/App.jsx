import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import Layout from "./components/Layout";
import { Loading } from "./components/ui";
import Login from "./pages/Login";
import Register from "./pages/Register";

// Admin
const AdminOverview = lazy(() => import("./pages/admin/Overview"));
const AdminPatients = lazy(() => import("./pages/admin/Patients"));
const AdminDoctors = lazy(() => import("./pages/admin/Doctors"));
const AdminDepartments = lazy(() => import("./pages/admin/Departments"));
const AdminAppointments = lazy(() => import("./pages/admin/Appointments"));
const AdminRecords = lazy(() => import("./pages/admin/Records"));
const AdminPrescriptions = lazy(() => import("./pages/admin/Prescriptions"));
const AdminBilling = lazy(() => import("./pages/admin/Billing"));
const AdminAdmissions = lazy(() => import("./pages/admin/Admissions"));
const AdminPharmacy = lazy(() => import("./pages/admin/Pharmacy"));

// Doctor
const DoctorOverview = lazy(() => import("./pages/doctor/Overview"));
const DoctorAppointments = lazy(() => import("./pages/doctor/Appointments"));
const DoctorRecords = lazy(() => import("./pages/doctor/Records"));
const DoctorPrescriptions = lazy(() => import("./pages/doctor/Prescriptions"));

// Patient
const PatientOverview = lazy(() => import("./pages/patient/Overview"));
const PatientBook = lazy(() => import("./pages/patient/Book"));
const PatientAppointments = lazy(() => import("./pages/patient/Appointments"));
const PatientRecords = lazy(() => import("./pages/patient/Records"));
const PatientPrescriptions = lazy(() => import("./pages/patient/Prescriptions"));
const PatientBills = lazy(() => import("./pages/patient/Bills"));
const PatientAdmissions = lazy(() => import("./pages/patient/Admissions"));
const PatientProfile = lazy(() => import("./pages/patient/Profile"));

function RequireRole({ role, children }) {
  const { user, ready } = useAuth();

  if (!ready) return <Loading label="Loading CarePoint…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />;

  return children;
}

function Home() {
  const { user, ready } = useAuth();

  if (!ready) return <Loading label="Loading CarePoint…" />;
  return <Navigate to={user ? `/${user.role}` : "/login"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route
                path="/admin"
                element={
                  <RequireRole role="admin">
                    <Layout />
                  </RequireRole>
                }
              >
                <Route index element={<AdminOverview />} />
                <Route path="patients" element={<AdminPatients />} />
                <Route path="doctors" element={<AdminDoctors />} />
                <Route path="departments" element={<AdminDepartments />} />
                <Route path="appointments" element={<AdminAppointments />} />
                <Route path="records" element={<AdminRecords />} />
                <Route path="prescriptions" element={<AdminPrescriptions />} />
                <Route path="billing" element={<AdminBilling />} />
                <Route path="admissions" element={<AdminAdmissions />} />
                <Route path="pharmacy" element={<AdminPharmacy />} />
              </Route>

              <Route
                path="/doctor"
                element={
                  <RequireRole role="doctor">
                    <Layout />
                  </RequireRole>
                }
              >
                <Route index element={<DoctorOverview />} />
                <Route path="appointments" element={<DoctorAppointments />} />
                <Route path="records" element={<DoctorRecords />} />
                <Route path="prescriptions" element={<DoctorPrescriptions />} />
              </Route>

              <Route
                path="/patient"
                element={
                  <RequireRole role="patient">
                    <Layout />
                  </RequireRole>
                }
              >
                <Route index element={<PatientOverview />} />
                <Route path="book" element={<PatientBook />} />
                <Route path="appointments" element={<PatientAppointments />} />
                <Route path="records" element={<PatientRecords />} />
                <Route path="prescriptions" element={<PatientPrescriptions />} />
                <Route path="bills" element={<PatientBills />} />
                <Route path="admissions" element={<PatientAdmissions />} />
                <Route path="profile" element={<PatientProfile />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
