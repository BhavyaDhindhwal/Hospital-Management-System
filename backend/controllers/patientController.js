
const { pool } = require("../config/db");

// GET /api/patients
// Admin: list patients with search
const getAllPatients = async (req, res) => {
  try {
    const search = (req.query.search || "").trim();

    const sql = `
      SELECT
        p.id AS patient_id,
        p.user_id,
        u.full_name,
        u.email,
        u.phone,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        p.address,
        p.emergency_contact,
        p.allergies,
        u.is_active,
        p.created_at
      FROM patients p
      INNER JOIN users u ON p.user_id = u.id
      WHERE
        (? = '' OR
         u.full_name LIKE CONCAT('%', ?, '%') OR
         u.email LIKE CONCAT('%', ?, '%') OR
         u.phone LIKE CONCAT('%', ?, '%') OR
         CAST(p.id AS CHAR) LIKE CONCAT('%', ?, '%'))
      ORDER BY p.id DESC
    `;

    const [patients] = await pool.execute(sql, [
      search,
      search,
      search,
      search,
      search,
    ]);

    res.status(200).json({
      success: true,
      count: patients.length,
      patients,
    });
  } catch (error) {
    console.error("Get patients error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch patients",
    });
  }
};

// GET /api/patients/:id
const getPatientById = async (req, res) => {
  try {
    const patientId = Number(req.params.id);

    if (!Number.isInteger(patientId) || patientId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient ID",
      });
    }

    const [patients] = await pool.execute(
      `
      SELECT
        p.id AS patient_id,
        p.user_id,
        u.full_name,
        u.email,
        u.phone,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        p.address,
        p.emergency_contact,
        p.allergies,
        u.is_active,
        p.created_at
      FROM patients p
      INNER JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
      `,
      [patientId]
    );

    if (patients.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    res.status(200).json({
      success: true,
      patient: patients[0],
    });
  } catch (error) {
    console.error("Get patient details error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch patient details",
    });
  }
};

// PATCH /api/patients/:id/status
const updatePatientStatus = async (req, res) => {
  try {
    const patientId = Number(req.params.id);
    const { is_active } = req.body;

    if (!Number.isInteger(patientId) || patientId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient ID",
      });
    }

    if (![0, 1, true, false].includes(is_active)) {
      return res.status(400).json({
        success: false,
        message: "is_active must be 0 or 1",
      });
    }

    const [result] = await pool.execute(
      `
      UPDATE users u
      INNER JOIN patients p ON p.user_id = u.id
      SET u.is_active = ?
      WHERE p.id = ?
      `,
      [Number(is_active), patientId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient not found or status unchanged",
      });
    }

    res.status(200).json({
      success: true,
      message: "Patient status updated successfully",
    });
  } catch (error) {
    console.error("Update patient status error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update patient status",
    });
  }
};

// GET /api/patients/me  (patient)
const getMyProfile = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `
      SELECT
        p.id AS patient_id,
        p.user_id,
        u.full_name,
        u.email,
        u.phone,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        p.address,
        p.emergency_contact,
        p.allergies,
        u.is_active,
        p.created_at
      FROM patients p
      INNER JOIN users u ON p.user_id = u.id
      WHERE p.user_id = ?
      `,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    res.status(200).json({ success: true, patient: rows[0] });
  } catch (error) {
    console.error("Get my profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
    });
  }
};

// PUT /api/patients/me  (patient)
const updateMyProfile = async (req, res) => {
  let connection;

  try {
    const {
      full_name,
      phone,
      date_of_birth,
      gender,
      blood_group,
      address,
      emergency_contact,
      allergies,
    } = req.body;

    if (full_name !== undefined && !String(full_name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Full name cannot be empty",
      });
    }

    if (gender && !["male", "female", "other"].includes(gender)) {
      return res.status(400).json({
        success: false,
        message: "Invalid gender",
      });
    }

    if (date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date of birth. Use YYYY-MM-DD",
      });
    }

    const clean = (value) => {
      if (value === undefined) return null;
      const text = String(value).trim();
      return text === "" ? null : text;
    };

    connection = await pool.getConnection();
    await connection.beginTransaction();

    await connection.execute(
      `UPDATE users
       SET full_name = COALESCE(?, full_name),
           phone = IF(?, ?, phone)
       WHERE id = ?`,
      [
        full_name === undefined ? null : String(full_name).trim(),
        phone === undefined ? 0 : 1,
        clean(phone),
        req.user.id,
      ]
    );

    // Only fields that were actually sent are changed.
    // An empty string clears the field; an omitted field is left untouched.
    const patientFields = {
      date_of_birth,
      gender,
      blood_group,
      address,
      emergency_contact,
      allergies,
    };

    const assignments = [];
    const values = [];

    for (const [column, value] of Object.entries(patientFields)) {
      if (value !== undefined) {
        assignments.push(`${column} = ?`);
        values.push(clean(value));
      }
    }

    if (assignments.length > 0) {
      await connection.execute(
        `UPDATE patients SET ${assignments.join(", ")} WHERE user_id = ?`,
        [...values, req.user.id]
      );
    }

    await connection.commit();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Update my profile error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This phone number is already in use",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update profile",
    });
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  getAllPatients,
  getPatientById,
  updatePatientStatus,
  getMyProfile,
  updateMyProfile,
};
