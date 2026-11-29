/**
 * End-to-end API smoke test.
 * Requires: database seeded (npm run seed) and the server running (npm start).
 *   npm run smoke
 */
const BASE = process.env.API_URL || "http://localhost:5000";
let passed = 0;
let failed = 0;

async function call(method, path, token, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}

function check(name, condition, extra = "") {
  if (condition) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name} ${extra}`); }
}

async function login(email, password) {
  const r = await call("POST", "/api/auth/login", null, { email, password });
  return r.data?.token;
}

(async () => {
  console.log("\n== Auth ==");
  const admin = await login("admin@carepoint.com", "Admin@12345");
  const doctor = await login("dr.sharma@carepoint.com", "Doctor@12345");
  const patient = await login("rahul@example.com", "Patient@12345");
  check("admin login", !!admin);
  check("doctor login", !!doctor);
  check("patient login", !!patient);
  check("wrong password rejected", (await call("POST", "/api/auth/login", null, { email: "admin@carepoint.com", password: "nope-nope" })).status === 401);

  const email = `smoke${Date.now()}@example.com`;
  const reg = await call("POST", "/api/auth/register", null, { full_name: "Smoke Tester", email, password: "Smoke@1234" });
  check("patient registration", reg.status === 201 && reg.data.token);

  console.log("\n== Access control ==");
  check("no token -> 401", (await call("GET", "/api/patients")).status === 401);
  check("patient cannot list patients", (await call("GET", "/api/patients", patient)).status === 403);
  check("doctor cannot list bills", (await call("GET", "/api/billing", doctor)).status === 403);
  check("patient cannot create bills", (await call("POST", "/api/billing", patient, {})).status === 403);

  console.log("\n== Admin ==");
  const stats = await call("GET", "/api/dashboard/stats", admin);
  check("dashboard stats", stats.status === 200 && stats.data.data.stats.totalDoctors >= 4);
  const patients = await call("GET", "/api/patients", admin);
  check("list patients", patients.status === 200 && patients.data.patients.length >= 3);
  const pid = patients.data.patients.find((p) => p.email === "rahul@example.com").patient_id;
  check("patient by id", (await call("GET", `/api/patients/${pid}`, admin)).status === 200);

  const deps = await call("GET", "/api/departments");
  check("departments (public)", deps.status === 200 && deps.data.departments.length >= 5);
  const newDep = await call("POST", "/api/departments", admin, { department_name: `Dept ${Date.now()}`, location: "Block Z" });
  check("create department", newDep.status === 201);
  check("update department", (await call("PUT", `/api/departments/${newDep.data.departmentId}`, admin, { location: "Block Y" })).status === 200);
  check("delete department", (await call("DELETE", `/api/departments/${newDep.data.departmentId}`, admin)).status === 200);

  const docs = await call("GET", "/api/doctors");
  check("doctors (public)", docs.status === 200 && docs.data.doctors.length >= 4);
  const newDoc = await call("POST", "/api/doctors", admin, {
    full_name: "Dr. Smoke", email: `drsmoke${Date.now()}@example.com`, password: "Doctor@12345",
    department_id: deps.data.departments[0].id, license_number: `LIC-${Date.now()}`, specialization: "Test", consultation_fee: 100, experience_years: 2,
  });
  check("create doctor", newDoc.status === 201);
  check("update doctor", (await call("PUT", `/api/doctors/${newDoc.data.doctorId}`, admin, { consultation_fee: 150 })).status === 200);
  check("deactivate doctor", (await call("DELETE", `/api/doctors/${newDoc.data.doctorId}`, admin)).status === 200);

  check("all appointments", (await call("GET", "/api/appointments", admin)).data?.appointments?.length >= 5);
  check("all medical records", (await call("GET", "/api/medical-records", admin)).data?.records?.length >= 2);
  const allRx = await call("GET", "/api/prescriptions", admin);
  check("all prescriptions (new)", allRx.status === 200 && allRx.data.prescriptions.length >= 1);
  check("all bills", (await call("GET", "/api/billing", admin)).data?.bills?.length >= 1);

  const meds = await call("GET", "/api/medicines", admin);
  check("medicines", meds.status === 200 && meds.data.medicines.length >= 10);
  check("low stock medicines", (await call("GET", "/api/medicines/low-stock", admin)).data?.count >= 2);
  const newMed = await call("POST", "/api/medicines", admin, { medicine_name: "Smoke Med", unit_price: 5, stock_quantity: 20 });
  check("add medicine", newMed.status === 201);
  check("update medicine", (await call("PUT", `/api/medicines/${newMed.data.medicine.id}`, admin, { stock_quantity: 30 })).status === 200);
  check("delete medicine", (await call("DELETE", `/api/medicines/${newMed.data.medicine.id}`, admin)).status === 200);

  console.log("\n== Rooms & admissions ==");
  const roomNo = `T-${Date.now() % 100000}`;
  const room = await call("POST", "/api/admissions/rooms", admin, { room_number: roomNo, room_type: "general", floor_number: 1, daily_charge: 500 });
  check("create room (new)", room.status === 201);
  check("update room (new)", (await call("PUT", `/api/admissions/rooms/${room.data.roomId}`, admin, { status: "maintenance" })).status === 200);
  check("cannot hand-mark room occupied", (await call("PUT", `/api/admissions/rooms/${room.data.roomId}`, admin, { status: "occupied" })).status === 400);
  await call("PUT", `/api/admissions/rooms/${room.data.roomId}`, admin, { status: "available" });
  const adm = await call("POST", "/api/admissions", admin, { patient_id: pid, room_id: room.data.roomId, admission_reason: "Smoke test" });
  check("admit patient", adm.status === 201);
  check("double admit blocked", (await call("POST", "/api/admissions", admin, { patient_id: pid, room_id: room.data.roomId })).status === 400);
  check("discharge patient", (await call("PUT", `/api/admissions/${adm.data.admission_id}/discharge`, admin)).status === 200);

  console.log("\n== Billing ==");
  const bill = await call("POST", "/api/billing", admin, { patient_id: pid, tax_amount: 10, items: [{ item_description: "Test", item_type: "other", quantity: 2, unit_price: 100 }] });
  check("create bill", bill.status === 201 && bill.data.bill.total_amount === 210);
  const bid = bill.data.bill.id;
  check("overpayment blocked", (await call("POST", `/api/billing/${bid}/payments`, admin, { amount: 999, payment_method: "cash" })).status === 400);
  const pay1 = await call("POST", `/api/billing/${bid}/payments`, admin, { amount: 100, payment_method: "cash" });
  check("partial payment -> partial", pay1.data?.bill_status === "partial");
  const pay2 = await call("POST", `/api/billing/${bid}/payments`, admin, { amount: 110, payment_method: "upi" });
  check("final payment -> paid", pay2.data?.bill_status === "paid");

  console.log("\n== Patient ==");
  const me = await call("GET", "/api/patients/me", patient);
  check("my profile (new)", me.status === 200 && me.data.patient.full_name === "Rahul Gupta");
  check("update my profile (new)", (await call("PUT", "/api/patients/me", patient, { blood_group: "B+", address: "Updated address", allergies: "Penicillin" })).status === 200);
  check("DATE returned as plain string", /^\d{4}-\d{2}-\d{2}$/.test(me.data.patient.date_of_birth));

  const tomorrow = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const slot = `${String(10 + (Date.now() % 8)).padStart(2, "0")}:15`;
  const docList = docs.data.doctors;
  const book = await call("POST", "/api/appointments", patient, { doctor_id: docList[1].id, appointment_date: tomorrow, appointment_time: slot, reason: "Smoke test" });
  check("book appointment", book.status === 201);
  const slots = await call("GET", `/api/appointments/booked-slots?doctor_id=${docList[1].id}&date=${tomorrow}`, patient);
  check("booked slots lists the new booking (new)", slots.data?.slots?.includes(slot));
  check("double booking blocked", (await call("POST", "/api/appointments", patient, { doctor_id: docList[1].id, appointment_date: tomorrow, appointment_time: slot })).status === 409);
  check("past date blocked", (await call("POST", "/api/appointments", patient, { doctor_id: docList[1].id, appointment_date: "2020-01-01", appointment_time: "10:00" })).status === 400);
  const mine = await call("GET", "/api/appointments/my-appointments", patient);
  check("my appointments", mine.data?.appointments?.some((a) => a.id === book.data.appointmentId));
  check("reschedule", (await call("PATCH", `/api/appointments/${book.data.appointmentId}/reschedule`, patient, { appointment_date: tomorrow, appointment_time: "17:45" })).status === 200);
  check("cancel", (await call("PATCH", `/api/appointments/${book.data.appointmentId}/cancel`, patient)).status === 200);
  check("my records", (await call("GET", "/api/medical-records/my-records", patient)).data?.records?.length >= 1);
  const myRx = await call("GET", "/api/prescriptions/my-records", patient);
  check("my prescriptions", myRx.data?.prescriptions?.length >= 1);
  const rxDetail = await call("GET", `/api/prescriptions/${myRx.data.prescriptions[0].id}`, patient);
  check("prescription detail has items", rxDetail.data?.items?.length >= 1);
  check("my bills", (await call("GET", "/api/billing/my-bills", patient)).data?.bills?.length >= 1);
  check("my admissions", (await call("GET", "/api/admissions/my-records", patient)).status === 200);

  console.log("\n== Doctor ==");
  const dAppts = await call("GET", "/api/appointments/doctor/my-appointments", doctor);
  check("doctor appointments", dAppts.data?.appointments?.length >= 1);
  const todo = dAppts.data.appointments.find((a) => a.status === "pending" || a.status === "confirmed");
  if (todo) {
    check("doctor confirms appointment", (await call("PATCH", `/api/appointments/${todo.id}/status`, doctor, { status: "confirmed" })).status === 200);
  }
  const done = dAppts.data.appointments.find((a) => a.status === "confirmed" && a.id !== undefined);
  // record + prescription (new)
  const firstPatient = dAppts.data.appointments[0];
  const rec = await call("POST", "/api/medical-records", doctor, { patient_id: firstPatient.patient_id, diagnosis: "Smoke diagnosis", symptoms: "none" });
  check("create medical record", rec.status === 201);
  check("update medical record", (await call("PUT", `/api/medical-records/${rec.data.recordId}`, doctor, { notes: "updated" })).status === 200);
  check("doctor sees own records", (await call("GET", "/api/medical-records/my-records", doctor)).data?.records?.length >= 1);
  check("prescription without items rejected", (await call("POST", "/api/prescriptions", doctor, { patient_id: firstPatient.patient_id, items: [] })).status === 400);
  const rx = await call("POST", "/api/prescriptions", doctor, {
    patient_id: firstPatient.patient_id, instructions: "After meals",
    items: [{ medicine_id: meds.data.medicines[0].id, dosage: "1 tab", frequency: "BD", duration: "5 days", quantity: 10 }],
  });
  check("create prescription (new)", rx.status === 201);
  check("doctor sees own prescriptions", (await call("GET", "/api/prescriptions/my-records", doctor)).data?.prescriptions?.length >= 1);
  check("doctor can read medicines", (await call("GET", "/api/medicines", doctor)).status === 200);
  check("admin deletes record", (await call("DELETE", `/api/medical-records/${rec.data.recordId}`, admin)).status === 200);

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
