
const { pool } = require("../config/db");

// ==========================================
// HELPER: GET DOCTOR AND PATIENT PROFILE IDS
// ==========================================

const getProfileIds = async (userId) => {
  const [rows] = await pool.query(
    `SELECT
       p.id AS patientId,
       d.id AS doctorId
     FROM users u
     LEFT JOIN patients p ON p.user_id = u.id
     LEFT JOIN doctors d ON d.user_id = u.id
     WHERE u.id = ?`,
    [userId]
  );

  return rows[0] || {
    patientId: null,
    doctorId: null
  };
};

// ==========================================
// GET ALL MEDICAL RECORDS (ADMIN)
// ==========================================

const getAllMedicalRecords = async (req, res) => {
  try {
    const [records] = await pool.query(`
      SELECT
        mr.*,
        pu.full_name AS patient_name,
        pu.email AS patient_email,
        du.full_name AS doctor_name,
        d.specialization,
        a.appointment_date,
        a.appointment_time
      FROM medical_records mr
      JOIN patients p ON mr.patient_id = p.id
      JOIN users pu ON p.user_id = pu.id
      JOIN doctors d ON mr.doctor_id = d.id
      JOIN users du ON d.user_id = du.id
      LEFT JOIN appointments a ON mr.appointment_id = a.id
      ORDER BY mr.record_date DESC
    `);

    return res.status(200).json({
      success: true,
      count: records.length,
      records
    });
  } catch (error) {
    console.error("Get Medical Records Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch medical records"
    });
  }
};

// ==========================================
// GET MEDICAL RECORD BY ID
// ==========================================

const getMedicalRecordById = async (req, res) => {
  try {
    const { id } = req.params;

    const [records] = await pool.query(
      `SELECT
         mr.*,
         pu.full_name AS patient_name,
         du.full_name AS doctor_name,
         d.specialization
       FROM medical_records mr
       JOIN patients p ON mr.patient_id = p.id
       JOIN users pu ON p.user_id = pu.id
       JOIN doctors d ON mr.doctor_id = d.id
       JOIN users du ON d.user_id = du.id
       WHERE mr.id = ?`,
      [id]
    );

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found"
      });
    }

    const record = records[0];

    if (req.user.role === "patient" || req.user.role === "doctor") {
      const profile = await getProfileIds(req.user.id);

      if (
        req.user.role === "patient" &&
        Number(record.patient_id) !== Number(profile.patientId)
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this medical record"
        });
      }

      if (
        req.user.role === "doctor" &&
        Number(record.doctor_id) !== Number(profile.doctorId)
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this medical record"
        });
      }
    }

    return res.status(200).json({
      success: true,
      record
    });
  } catch (error) {
    console.error("Get Medical Record Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch medical record"
    });
  }
};

// ==========================================
// GET MY MEDICAL RECORDS
// ==========================================

const getMyMedicalRecords = async (req, res) => {
  try {
    let query;
    let params;

    if (req.user.role === "patient") {
      query = `
        SELECT
          mr.*,
          du.full_name AS doctor_name,
          d.specialization
        FROM medical_records mr
        JOIN patients p ON mr.patient_id = p.id
        JOIN doctors d ON mr.doctor_id = d.id
        JOIN users du ON d.user_id = du.id
        WHERE p.user_id = ?
        ORDER BY mr.record_date DESC
      `;

      params = [req.user.id];

    } else if (req.user.role === "doctor") {
      query = `
        SELECT
          mr.*,
          pu.full_name AS patient_name,
          du.full_name AS doctor_name
        FROM medical_records mr
        JOIN patients p ON mr.patient_id = p.id
        JOIN users pu ON p.user_id = pu.id
        JOIN doctors d ON mr.doctor_id = d.id
        JOIN users du ON d.user_id = du.id
        WHERE d.user_id = ?
        ORDER BY mr.record_date DESC
      `;

      params = [req.user.id];

    } else {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const [records] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      count: records.length,
      records
    });
  } catch (error) {
    console.error("Get My Medical Records Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch medical records"
    });
  }
};

// ==========================================
// CREATE MEDICAL RECORD (DOCTOR)
// ==========================================

const createMedicalRecord = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const {
      patient_id,
      appointment_id,
      diagnosis,
      symptoms,
      treatment,
      notes
    } = req.body;

    // Resolve logged-in doctor's actual profile ID
    const profile = await getProfileIds(req.user.id);
    const doctorId = profile.doctorId;

    if (!doctorId) {
      return res.status(403).json({
        success: false,
        message: "Doctor profile not found"
      });
    }

    // Validate patient ID and diagnosis
    if (
      !Number.isInteger(Number(patient_id)) ||
      Number(patient_id) <= 0 ||
      typeof diagnosis !== "string" ||
      !diagnosis.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid patient ID and diagnosis are required"
      });
    }

    if (
      appointment_id !== undefined &&
      appointment_id !== null &&
      (
        !Number.isInteger(Number(appointment_id)) ||
        Number(appointment_id) <= 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID"
      });
    }

    connection = await pool.getConnection();

    await connection.beginTransaction();
    transactionStarted = true;

    // Check whether patient exists
    const [patients] = await connection.query(
      "SELECT id FROM patients WHERE id = ?",
      [Number(patient_id)]
    );

    if (patients.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    // Validate appointment and prevent duplicate records
    if (appointment_id !== undefined && appointment_id !== null) {
      // Lock appointment row to avoid concurrent duplicate creation
      const [appointments] = await connection.query(
        `SELECT id, patient_id, doctor_id, status
         FROM appointments
         WHERE id = ?
         FOR UPDATE`,
        [Number(appointment_id)]
      );

      if (appointments.length === 0) {
        await connection.rollback();
        transactionStarted = false;

        return res.status(404).json({
          success: false,
          message: "Appointment not found"
        });
      }

      const appointment = appointments[0];

      if (
        Number(appointment.patient_id) !== Number(patient_id) ||
        Number(appointment.doctor_id) !== Number(doctorId)
      ) {
        await connection.rollback();
        transactionStarted = false;

        return res.status(400).json({
          success: false,
          message: "Invalid appointment for this patient and doctor"
        });
      }

      if (appointment.status === "cancelled") {
        await connection.rollback();
        transactionStarted = false;

        return res.status(400).json({
          success: false,
          message: "Cannot create a medical record for a cancelled appointment"
        });
      }

      const [existingRecords] = await connection.query(
        `SELECT id, appointment_id
         FROM medical_records
         WHERE appointment_id = ?
         LIMIT 1`,
        [Number(appointment_id)]
      );

      console.log("Medical Record Duplicate Check:", {
        appointmentId: Number(appointment_id),
        matchingRecords: existingRecords.length,
        existingRecordIds: existingRecords.map(record => record.id)
      });

      if (existingRecords.length > 0) {
        await connection.rollback();
        transactionStarted = false;

        return res.status(409).json({
          success: false,
          message: "Medical record already exists for this appointment",
          existingRecordId: existingRecords[0].id
        });
      }
    }

    // Insert new medical record
    const [result] = await connection.query(
      `INSERT INTO medical_records
       (
         patient_id,
         doctor_id,
         appointment_id,
         diagnosis,
         symptoms,
         treatment,
         notes
       )
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(patient_id),
        Number(doctorId),
        appointment_id ? Number(appointment_id) : null,
        diagnosis.trim(),
        symptoms || null,
        treatment || null,
        notes || null
      ]
    );

    await connection.commit();
    transactionStarted = false;

    return res.status(201).json({
      success: true,
      message: "Medical record created successfully",
      recordId: result.insertId
    });

  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
      transactionStarted = false;
    }

    console.error("Create Medical Record Error:", {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage,
      sqlState: error.sqlState
    });

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "A medical record already exists for this appointment"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create medical record"
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// ==========================================
// UPDATE MEDICAL RECORD (DOCTOR)
// ==========================================

const updateMedicalRecord = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      diagnosis,
      symptoms,
      treatment,
      notes
    } = req.body;

    const profile = await getProfileIds(req.user.id);
    const doctorId = profile.doctorId;

    if (!doctorId) {
      return res.status(403).json({
        success: false,
        message: "Doctor profile not found"
      });
    }

    const [records] = await pool.query(
      `SELECT id
       FROM medical_records
       WHERE id = ? AND doctor_id = ?`,
      [id, doctorId]
    );

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found or access denied"
      });
    }

    if (
      diagnosis !== undefined &&
      (typeof diagnosis !== "string" || !diagnosis.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Diagnosis cannot be empty"
      });
    }

    if (
      diagnosis === undefined &&
      symptoms === undefined &&
      treatment === undefined &&
      notes === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "At least one field is required to update"
      });
    }

    await pool.query(
      `UPDATE medical_records
       SET
         diagnosis = COALESCE(?, diagnosis),
         symptoms = COALESCE(?, symptoms),
         treatment = COALESCE(?, treatment),
         notes = COALESCE(?, notes)
       WHERE id = ? AND doctor_id = ?`,
      [
        diagnosis === undefined ? null : diagnosis.trim(),
        symptoms === undefined ? null : symptoms,
        treatment === undefined ? null : treatment,
        notes === undefined ? null : notes,
        id,
        doctorId
      ]
    );

    return res.status(200).json({
      success: true,
      message: "Medical record updated successfully"
    });

  } catch (error) {
    console.error("Update Medical Record Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update medical record"
    });
  }
};

// ==========================================
// DELETE MEDICAL RECORD (ADMIN)
// ==========================================

const deleteMedicalRecord = async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query(
      "DELETE FROM medical_records WHERE id = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Medical record deleted successfully"
    });

  } catch (error) {
    console.error("Delete Medical Record Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete medical record"
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getAllMedicalRecords,
  getMedicalRecordById,
  getMyMedicalRecords,
  createMedicalRecord,
  updateMedicalRecord,
  deleteMedicalRecord
};
