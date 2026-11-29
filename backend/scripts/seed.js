/**
 * Seed script - creates the first admin account and demo data.
 *
 *   npm run seed            -> admin + demo data (skips what already exists)
 *   npm run seed -- --admin -> only the admin account
 *
 * Demo logins (change these passwords after first login):
 *   admin@carepoint.com     / Admin@12345
 *   dr.sharma@carepoint.com / Doctor@12345
 *   rahul@example.com       / Patient@12345
 */
require("dotenv").config();

const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");

const adminOnly = process.argv.includes("--admin");

const ADMIN = {
  full_name: "System Administrator",
  email: "admin@carepoint.com",
  phone: "9000000001",
  password: "Admin@12345",
};

async function roleId(name) {
  const [rows] = await pool.query(
    "SELECT id FROM roles WHERE role_name = ?",
    [name]
  );
  if (!rows.length) throw new Error(`Role '${name}' missing. Run schema.sql first.`);
  return rows[0].id;
}

async function ensureUser(role, { full_name, email, phone, password }) {
  const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
  if (existing.length) return { id: existing[0].id, created: false };

  const hash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    `INSERT INTO users (role_id, full_name, email, phone, password_hash, email_verified)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [await roleId(role), full_name, email, phone, hash]
  );
  return { id: result.insertId, created: true };
}

async function main() {
  // ---------- Admin ----------
  const admin = await ensureUser("admin", ADMIN);
  console.log(admin.created ? "Admin created" : "Admin already exists", `-> ${ADMIN.email}`);

  if (adminOnly) return;

  // ---------- Departments ----------
  const departments = [
    ["Cardiology", "Heart and blood vessel care", "Block A, Floor 2"],
    ["Neurology", "Brain and nervous system", "Block B, Floor 1"],
    ["Orthopedics", "Bones, joints and muscles", "Block A, Floor 1"],
    ["Pediatrics", "Child healthcare", "Block C, Floor 1"],
    ["General Medicine", "Primary and general care", "Block A, Ground Floor"],
  ];
  for (const [name, description, location] of departments) {
    await pool.query(
      `INSERT INTO departments (department_name, description, location)
       VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE description = VALUES(description)`,
      [name, description, location]
    );
  }
  const [deps] = await pool.query("SELECT id, department_name FROM departments");
  const dep = Object.fromEntries(deps.map((d) => [d.department_name, d.id]));

  // ---------- Doctors ----------
  const doctors = [
    { full_name: "Dr. Anil Sharma", email: "dr.sharma@carepoint.com", phone: "9000000011", dept: "Cardiology", license: "MCI-10001", spec: "Cardiologist", qual: "MD, DM Cardiology", exp: 15, fee: 800 },
    { full_name: "Dr. Priya Mehta", email: "dr.mehta@carepoint.com", phone: "9000000012", dept: "Neurology", license: "MCI-10002", spec: "Neurologist", qual: "MD, DM Neurology", exp: 11, fee: 900 },
    { full_name: "Dr. Rohan Verma", email: "dr.verma@carepoint.com", phone: "9000000013", dept: "Orthopedics", license: "MCI-10003", spec: "Orthopedic Surgeon", qual: "MS Orthopedics", exp: 9, fee: 700 },
    { full_name: "Dr. Sunita Rao", email: "dr.rao@carepoint.com", phone: "9000000014", dept: "Pediatrics", license: "MCI-10004", spec: "Pediatrician", qual: "MD Pediatrics", exp: 7, fee: 500 },
  ];
  const doctorIds = [];
  for (const d of doctors) {
    const u = await ensureUser("doctor", { ...d, password: "Doctor@12345" });
    const [ex] = await pool.query("SELECT id FROM doctors WHERE user_id = ?", [u.id]);
    if (ex.length) {
      doctorIds.push(ex[0].id);
      continue;
    }
    const [r] = await pool.query(
      `INSERT INTO doctors (user_id, department_id, license_number, specialization,
         qualification, experience_years, consultation_fee, bio)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [u.id, dep[d.dept], d.license, d.spec, d.qual, d.exp, d.fee,
       `${d.full_name} is an experienced ${d.spec.toLowerCase()} at CarePoint.`]
    );
    doctorIds.push(r.insertId);
  }

  // ---------- Patients ----------
  const patients = [
    { full_name: "Rahul Gupta", email: "rahul@example.com", phone: "9100000001", dob: "1990-04-12", gender: "male", blood: "B+", address: "Sector 14, Gurugram", emergency: "9100000011", allergies: "Penicillin" },
    { full_name: "Anjali Singh", email: "anjali@example.com", phone: "9100000002", dob: "1985-09-30", gender: "female", blood: "O+", address: "Sohna Road, Gurugram", emergency: "9100000012", allergies: null },
    { full_name: "Mohit Kumar", email: "mohit@example.com", phone: "9100000003", dob: "2001-01-21", gender: "male", blood: "A-", address: "Model Town, Delhi", emergency: "9100000013", allergies: "Dust" },
  ];
  const patientIds = [];
  for (const p of patients) {
    const u = await ensureUser("patient", { ...p, password: "Patient@12345" });
    const [ex] = await pool.query("SELECT id FROM patients WHERE user_id = ?", [u.id]);
    if (ex.length) {
      patientIds.push(ex[0].id);
      continue;
    }
    const [r] = await pool.query(
      `INSERT INTO patients (user_id, date_of_birth, gender, blood_group, address, emergency_contact, allergies)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [u.id, p.dob, p.gender, p.blood, p.address, p.emergency, p.allergies]
    );
    patientIds.push(r.insertId);
  }

  // ---------- Rooms ----------
  const rooms = [
    ["G-101", "general", 1, 1000], ["G-102", "general", 1, 1000],
    ["G-103", "general", 1, 1000], ["P-201", "private", 2, 3000],
    ["P-202", "private", 2, 3000], ["ICU-1", "icu", 3, 8000],
    ["ICU-2", "icu", 3, 8000], ["OT-1", "operation", 3, 12000],
  ];
  for (const [num, type, floor, charge] of rooms) {
    await pool.query(
      `INSERT INTO rooms (room_number, room_type, floor_number, daily_charge)
       VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE daily_charge = daily_charge`,
      [num, type, floor, charge]
    );
  }

  // ---------- Medicines ----------
  const [[{ medCount }]] = await pool.query("SELECT COUNT(*) AS medCount FROM medicines");
  if (medCount === 0) {
    const medicines = [
      ["Paracetamol 500mg", "Cipla", "Analgesic", "PCM-2401", "2028-06-30", 500, 2.5],
      ["Amoxicillin 250mg", "Sun Pharma", "Antibiotic", "AMX-2402", "2027-12-31", 200, 8],
      ["Azithromycin 500mg", "Zydus", "Antibiotic", "AZI-2403", "2027-09-30", 150, 22],
      ["Atorvastatin 10mg", "Lupin", "Cardiac", "ATV-2404", "2028-03-31", 300, 6.5],
      ["Metformin 500mg", "USV", "Antidiabetic", "MET-2405", "2028-01-31", 400, 3],
      ["Pantoprazole 40mg", "Alkem", "Antacid", "PAN-2406", "2027-11-30", 250, 5],
      ["Cetirizine 10mg", "Cipla", "Antihistamine", "CET-2407", "2028-05-31", 8, 2],
      ["Ibuprofen 400mg", "Abbott", "Analgesic", "IBU-2408", "2027-10-31", 6, 3.5],
      ["Amlodipine 5mg", "Torrent", "Cardiac", "AML-2409", "2028-02-28", 320, 4],
      ["ORS Sachet", "FDC", "Supplement", "ORS-2410", "2027-08-31", 600, 12],
    ];
    for (const m of medicines) {
      await pool.query(
        `INSERT INTO medicines (medicine_name, manufacturer, category, batch_number,
           expiry_date, stock_quantity, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, m
      );
    }
  }

  // ---------- Appointments / records / prescriptions / bills ----------
  const [[{ apptCount }]] = await pool.query("SELECT COUNT(*) AS apptCount FROM appointments");
  if (apptCount === 0) {
    const day = (offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return d.toISOString().slice(0, 10);
    };

    const appts = [
      [patientIds[0], doctorIds[0], day(-7), "10:00:00", "Chest discomfort", "completed"],
      [patientIds[1], doctorIds[1], day(-3), "11:30:00", "Recurring headache", "completed"],
      [patientIds[0], doctorIds[2], day(1), "09:30:00", "Knee pain", "confirmed"],
      [patientIds[2], doctorIds[3], day(2), "15:00:00", "Seasonal allergy", "pending"],
      [patientIds[1], doctorIds[0], day(4), "12:00:00", "Routine heart check-up", "pending"],
    ];
    const apptIds = [];
    for (const a of appts) {
      const [r] = await pool.query(
        `INSERT INTO appointments (patient_id, doctor_id, appointment_date,
           appointment_time, reason, status) VALUES (?, ?, ?, ?, ?, ?)`, a
      );
      apptIds.push(r.insertId);
    }

    await pool.query(
      `INSERT INTO medical_records (patient_id, doctor_id, appointment_id, diagnosis, symptoms, treatment, notes)
       VALUES (?, ?, ?, 'Mild hypertension', 'Chest tightness, fatigue', 'Lifestyle changes and medication', 'Review after 4 weeks')`,
      [patientIds[0], doctorIds[0], apptIds[0]]
    );
    await pool.query(
      `INSERT INTO medical_records (patient_id, doctor_id, appointment_id, diagnosis, symptoms, treatment, notes)
       VALUES (?, ?, ?, 'Tension headache', 'Headache, stiff neck', 'Rest, hydration, pain relief', 'Avoid long screen time')`,
      [patientIds[1], doctorIds[1], apptIds[1]]
    );

    const [meds] = await pool.query("SELECT id, medicine_name FROM medicines");
    const med = Object.fromEntries(meds.map((m) => [m.medicine_name, m.id]));

    const [pr] = await pool.query(
      `INSERT INTO prescriptions (patient_id, doctor_id, appointment_id, instructions)
       VALUES (?, ?, ?, 'Take medicines after meals. Avoid salty food.')`,
      [patientIds[0], doctorIds[0], apptIds[0]]
    );
    await pool.query(
      `INSERT INTO prescription_items (prescription_id, medicine_id, dosage, frequency, duration, quantity, instructions)
       VALUES (?, ?, '5mg', 'Once daily', '30 days', 30, 'Morning'),
              (?, ?, '10mg', 'Once daily', '30 days', 30, 'Night')`,
      [pr.insertId, med["Amlodipine 5mg"], pr.insertId, med["Atorvastatin 10mg"]]
    );

    // Bill for the first completed appointment, partly paid
    const [bill] = await pool.query(
      `INSERT INTO bills (patient_id, appointment_id, bill_number, subtotal, tax_amount,
         discount_amount, total_amount, status)
       VALUES (?, ?, ?, 1100, 55, 0, 1155, 'partial')`,
      [patientIds[0], apptIds[0], `HMS-${day(-7).replace(/-/g, "")}-SEED01`]
    );
    await pool.query(
      `INSERT INTO bill_items (bill_id, item_description, item_type, quantity, unit_price, total_price)
       VALUES (?, 'Cardiology consultation', 'consultation', 1, 800, 800),
              (?, 'ECG', 'procedure', 1, 300, 300)`,
      [bill.insertId, bill.insertId]
    );
    await pool.query(
      `INSERT INTO payments (bill_id, amount, payment_method, transaction_reference, payment_status)
       VALUES (?, 500, 'upi', 'UPI-DEMO-001', 'completed')`,
      [bill.insertId]
    );

    // One active admission
    const [[room]] = await pool.query("SELECT id FROM rooms WHERE room_number = 'P-201'");
    await pool.query(
      `INSERT INTO admissions (patient_id, room_id, admission_reason, status)
       VALUES (?, ?, 'Observation after chest pain', 'admitted')`,
      [patientIds[1], room.id]
    );
    await pool.query("UPDATE rooms SET status = 'occupied' WHERE id = ?", [room.id]);
  }

  console.log("Demo data ready.");
  console.log("  Admin   : admin@carepoint.com     / Admin@12345");
  console.log("  Doctor  : dr.sharma@carepoint.com / Doctor@12345");
  console.log("  Patient : rahul@example.com       / Patient@12345");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
