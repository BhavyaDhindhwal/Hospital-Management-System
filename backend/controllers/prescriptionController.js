
const { pool: db } = require("../config/db");

// Get prescriptions for logged-in patient or doctor
const getMyPrescriptions = async (req, res) => {
  try {
    let query;
    let params;

    if (req.user.role === "patient") {
      query = `
        SELECT
          p.*,
          d.id AS doctor_profile_id,
          u.full_name AS doctor_name
        FROM prescriptions p
        JOIN doctors d ON p.doctor_id = d.id
        JOIN users u ON d.user_id = u.id
        WHERE p.patient_id = (
          SELECT id
          FROM patients
          WHERE user_id = ?
        )
        ORDER BY p.prescription_date DESC
      `;

      params = [req.user.id];

    } else if (req.user.role === "doctor") {
      query = `
        SELECT
          p.*,
          pt.id AS patient_profile_id,
          u.full_name AS patient_name
        FROM prescriptions p
        JOIN patients pt ON p.patient_id = pt.id
        JOIN users u ON pt.user_id = u.id
        WHERE p.doctor_id = (
          SELECT id
          FROM doctors
          WHERE user_id = ?
        )
        ORDER BY p.prescription_date DESC
      `;

      params = [req.user.id];

    } else {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const [prescriptions] = await db.query(query, params);

    return res.status(200).json({
      success: true,
      count: prescriptions.length,
      prescriptions
    });

  } catch (error) {
    console.error("Get prescriptions error:", error.message);
    console.error(error.sqlMessage || "");

    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};


// Get prescription by ID
const getPrescriptionById = async (req, res) => {
  try {
    const prescriptionId = Number(req.params.id);

    if (
      !Number.isInteger(prescriptionId) ||
      prescriptionId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid prescription ID"
      });
    }

    // Get prescription with patient and doctor details
    const [rows] = await db.query(
      `
        SELECT
          p.*,
          patient_user.full_name AS patient_name,
          doctor_user.full_name AS doctor_name
        FROM prescriptions p
        JOIN patients pt ON p.patient_id = pt.id
        JOIN users patient_user ON pt.user_id = patient_user.id
        JOIN doctors d ON p.doctor_id = d.id
        JOIN users doctor_user ON d.user_id = doctor_user.id
        WHERE p.id = ?
      `,
      [prescriptionId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Prescription not found"
      });
    }

    const prescription = rows[0];

    // Patient can only access their own prescription
    if (req.user.role === "patient") {
      const [patient] = await db.query(
        `
          SELECT id
          FROM patients
          WHERE user_id = ?
        `,
        [req.user.id]
      );

      if (
        patient.length === 0 ||
        Number(patient[0].id) !==
          Number(prescription.patient_id)
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied"
        });
      }
    }

    // Doctor can only access prescriptions written by them
    if (req.user.role === "doctor") {
      const [doctor] = await db.query(
        `
          SELECT id
          FROM doctors
          WHERE user_id = ?
        `,
        [req.user.id]
      );

      if (
        doctor.length === 0 ||
        Number(doctor[0].id) !==
          Number(prescription.doctor_id)
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied"
        });
      }
    }

    // Only admin, doctor, and patient roles are allowed
    if (!["admin", "doctor", "patient"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    // Get medicines included in this prescription
    const [items] = await db.query(
      `
        SELECT
          pi.*,
          m.medicine_name AS medicine_name
        FROM prescription_items pi
        JOIN medicines m ON pi.medicine_id = m.id
        WHERE pi.prescription_id = ?
      `,
      [prescriptionId]
    );

    return res.status(200).json({
      success: true,
      prescription,
      items
    });

  } catch (error) {
    console.error("Get prescription by ID ERROR:");
    console.error(error.message);
    console.error(error.sqlMessage || "");
    console.error(error.stack);

    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

// ==========================================
// GET ALL PRESCRIPTIONS (ADMIN)
// ==========================================
const getAllPrescriptions = async (req, res) => {
  try {
    const [prescriptions] = await db.query(
      `
        SELECT
          p.*,
          patient_user.full_name AS patient_name,
          doctor_user.full_name AS doctor_name,
          (
            SELECT COUNT(*)
            FROM prescription_items pi
            WHERE pi.prescription_id = p.id
          ) AS item_count
        FROM prescriptions p
        JOIN patients pt ON p.patient_id = pt.id
        JOIN users patient_user ON pt.user_id = patient_user.id
        JOIN doctors d ON p.doctor_id = d.id
        JOIN users doctor_user ON d.user_id = doctor_user.id
        ORDER BY p.prescription_date DESC
      `
    );

    return res.status(200).json({
      success: true,
      count: prescriptions.length,
      prescriptions
    });
  } catch (error) {
    console.error("Get All Prescriptions Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch prescriptions"
    });
  }
};

// ==========================================
// CREATE PRESCRIPTION (DOCTOR)
// ==========================================
const createPrescription = async (req, res) => {
  let connection;

  try {
    const { patient_id, appointment_id, instructions, items } = req.body;

    const patientId = Number(patient_id);

    if (!Number.isInteger(patientId) || patientId <= 0) {
      return res.status(400).json({
        success: false,
        message: "A valid patient is required"
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one medicine is required"
      });
    }

    const cleanItems = [];

    for (const item of items) {
      const medicineId = Number(item.medicine_id);
      const quantity = Number(item.quantity);

      if (
        !Number.isInteger(medicineId) ||
        medicineId <= 0 ||
        !Number.isInteger(quantity) ||
        quantity <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Each medicine needs a valid medicine and quantity"
        });
      }

      cleanItems.push({
        medicine_id: medicineId,
        dosage: item.dosage ? String(item.dosage).trim() : null,
        frequency: item.frequency ? String(item.frequency).trim() : null,
        duration: item.duration ? String(item.duration).trim() : null,
        quantity,
        instructions: item.instructions
          ? String(item.instructions).trim()
          : null
      });
    }

    const [doctors] = await db.query(
      "SELECT id FROM doctors WHERE user_id = ?",
      [req.user.id]
    );

    if (doctors.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Doctor profile not found"
      });
    }

    const doctorId = doctors[0].id;

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [patients] = await connection.query(
      "SELECT id FROM patients WHERE id = ?",
      [patientId]
    );

    if (patients.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    if (appointment_id) {
      const [appointments] = await connection.query(
        `SELECT id, patient_id, doctor_id
         FROM appointments
         WHERE id = ?`,
        [Number(appointment_id)]
      );

      if (
        appointments.length === 0 ||
        Number(appointments[0].patient_id) !== patientId ||
        Number(appointments[0].doctor_id) !== Number(doctorId)
      ) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "Invalid appointment for this patient and doctor"
        });
      }
    }

    const medicineIds = [...new Set(cleanItems.map((i) => i.medicine_id))];

    const [medicines] = await connection.query(
      "SELECT id FROM medicines WHERE id IN (?)",
      [medicineIds]
    );

    if (medicines.length !== medicineIds.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "One or more medicines were not found"
      });
    }

    const [result] = await connection.query(
      `INSERT INTO prescriptions
       (patient_id, doctor_id, appointment_id, instructions)
       VALUES (?, ?, ?, ?)`,
      [
        patientId,
        doctorId,
        appointment_id ? Number(appointment_id) : null,
        instructions ? String(instructions).trim() : null
      ]
    );

    for (const item of cleanItems) {
      await connection.query(
        `INSERT INTO prescription_items
         (prescription_id, medicine_id, dosage, frequency,
          duration, quantity, instructions)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          result.insertId,
          item.medicine_id,
          item.dosage,
          item.frequency,
          item.duration,
          item.quantity,
          item.instructions
        ]
      );
    }

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Prescription created successfully",
      prescriptionId: result.insertId
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Create Prescription Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to create prescription"
    });
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  getMyPrescriptions,
  getPrescriptionById,
  getAllPrescriptions,
  createPrescription
};
