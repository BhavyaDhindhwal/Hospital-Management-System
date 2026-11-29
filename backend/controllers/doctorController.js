
const { pool } = require("../config/db");
const bcrypt = require("bcryptjs");

// ==========================================
// GET ALL DOCTORS
// ==========================================

const getAllDoctors = async (req, res) => {
  try {
    const [doctors] = await pool.query(`
      SELECT
        d.id,
        d.user_id,
        u.full_name,
        u.email,
        u.phone,
        d.department_id,
        dep.department_name,
        d.license_number,
        d.specialization,
        d.qualification,
        d.experience_years,
        d.consultation_fee,
        d.bio,
        d.created_at
      FROM doctors d
      JOIN users u ON d.user_id = u.id
      JOIN departments dep ON d.department_id = dep.id
      WHERE u.is_active = 1
      ORDER BY d.id ASC
    `);

    res.status(200).json({
      success: true,
      count: doctors.length,
      doctors
    });
  } catch (error) {
    console.error("Get Doctors Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch doctors"
    });
  }
};

// ==========================================
// GET DOCTOR BY ID
// ==========================================

const getDoctorById = async (req, res) => {
  try {
    const [doctors] = await pool.query(`
      SELECT
        d.id,
        d.user_id,
        u.full_name,
        u.email,
        u.phone,
        d.department_id,
        dep.department_name,
        d.license_number,
        d.specialization,
        d.qualification,
        d.experience_years,
        d.consultation_fee,
        d.bio,
        d.created_at
      FROM doctors d
      JOIN users u ON d.user_id = u.id
      JOIN departments dep ON d.department_id = dep.id
      WHERE d.id = ? AND u.is_active = 1
    `, [req.params.id]);

    if (doctors.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found"
      });
    }

    res.status(200).json({
      success: true,
      doctor: doctors[0]
    });
  } catch (error) {
    console.error("Get Doctor Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch doctor"
    });
  }
};

// ==========================================
// CREATE DOCTOR
// ==========================================

const createDoctor = async (req, res) => {
  let connection;

  try {
    const {
      full_name,
      email,
      phone,
      password,
      department_id,
      license_number,
      specialization,
      qualification,
      experience_years,
      consultation_fee,
      bio
    } = req.body;

    if (
      !full_name?.trim() ||
      !email?.trim() ||
      !password ||
      !department_id ||
      !license_number?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, password, department and license number are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    if (
      experience_years !== undefined &&
      (!Number.isInteger(Number(experience_years)) ||
       Number(experience_years) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Experience years must be a non-negative integer"
      });
    }

    if (
      consultation_fee !== undefined &&
      (!Number.isFinite(Number(consultation_fee)) ||
       Number(consultation_fee) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Consultation fee must be a non-negative number"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [existingUser] = await pool.query(
      "SELECT id FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    const [existingLicense] = await pool.query(
      "SELECT id FROM doctors WHERE license_number = ?",
      [license_number.trim()]
    );

    if (existingLicense.length > 0) {
      return res.status(409).json({
        success: false,
        message: "License number is already registered"
      });
    }

    const [department] = await pool.query(
      "SELECT id FROM departments WHERE id = ?",
      [department_id]
    );

    if (department.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Department not found"
      });
    }

    const [roles] = await pool.query(
      "SELECT id FROM roles WHERE role_name = 'doctor'"
    );

    if (roles.length === 0) {
      return res.status(500).json({
        success: false,
        message: "Doctor role is not configured"
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [userResult] = await connection.query(
      `INSERT INTO users
       (role_id, full_name, email, phone, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [
        roles[0].id,
        full_name.trim(),
        normalizedEmail,
        phone?.trim() || null,
        passwordHash
      ]
    );

    const [doctorResult] = await connection.query(
      `INSERT INTO doctors
       (
         user_id,
         department_id,
         license_number,
         specialization,
         qualification,
         experience_years,
         consultation_fee,
         bio
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userResult.insertId,
        Number(department_id),
        license_number.trim(),
        specialization || null,
        qualification || null,
        experience_years === undefined ? 0 : Number(experience_years),
        consultation_fee === undefined ? 0 : Number(consultation_fee),
        bio || null
      ]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Doctor created successfully",
      doctorId: doctorResult.insertId,
      userId: userResult.insertId
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Create Doctor Error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "Email, phone or license number already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create doctor"
    });
  } finally {
    if (connection) connection.release();
  }
};

// ==========================================
// UPDATE DOCTOR
// ==========================================

const updateDoctor = async (req, res) => {
  const {
    full_name,
    email,
    phone,
    department_id,
    license_number,
    specialization,
    qualification,
    experience_years,
    consultation_fee,
    bio
  } = req.body;

  let connection;

  try {
    const doctorId = req.params.id;

    const [existing] = await pool.query(
      `SELECT d.id, d.user_id
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       WHERE d.id = ? AND u.is_active = 1`,
      [doctorId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found"
      });
    }

    if (email !== undefined && !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Email cannot be empty"
      });
    }

    if (full_name !== undefined && !full_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Full name cannot be empty"
      });
    }

    if (license_number !== undefined && !license_number.trim()) {
      return res.status(400).json({
        success: false,
        message: "License number cannot be empty"
      });
    }

    if (
      experience_years !== undefined &&
      (!Number.isInteger(Number(experience_years)) ||
       Number(experience_years) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Experience years must be a non-negative integer"
      });
    }

    if (
      consultation_fee !== undefined &&
      (!Number.isFinite(Number(consultation_fee)) ||
       Number(consultation_fee) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Consultation fee must be a non-negative number"
      });
    }

    if (department_id !== undefined) {
      const [department] = await pool.query(
        "SELECT id FROM departments WHERE id = ?",
        [department_id]
      );

      if (department.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Department not found"
        });
      }
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const userId = existing[0].user_id;

    if (email !== undefined) {
      const normalizedEmail = email.trim().toLowerCase();

      const [duplicateEmail] = await connection.query(
        "SELECT id FROM users WHERE email = ? AND id != ?",
        [normalizedEmail, userId]
      );

      if (duplicateEmail.length > 0) {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          message: "Email is already registered"
        });
      }
    }

    if (license_number !== undefined) {
      const [duplicateLicense] = await connection.query(
        "SELECT id FROM doctors WHERE license_number = ? AND id != ?",
        [license_number.trim(), doctorId]
      );

      if (duplicateLicense.length > 0) {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          message: "License number is already registered"
        });
      }
    }

    await connection.query(
      `UPDATE users
       SET full_name = COALESCE(?, full_name),
           email = COALESCE(?, email),
           phone = COALESCE(?, phone)
       WHERE id = ?`,
      [
        full_name === undefined ? null : full_name.trim(),
        email === undefined ? null : email.trim().toLowerCase(),
        phone === undefined ? null : (phone.trim() || null),
        userId
      ]
    );

    await connection.query(
      `UPDATE doctors
       SET department_id = COALESCE(?, department_id),
           license_number = COALESCE(?, license_number),
           specialization = COALESCE(?, specialization),
           qualification = COALESCE(?, qualification),
           experience_years = COALESCE(?, experience_years),
           consultation_fee = COALESCE(?, consultation_fee),
           bio = COALESCE(?, bio)
       WHERE id = ?`,
      [
        department_id ?? null,
        license_number === undefined ? null : license_number.trim(),
        specialization ?? null,
        qualification ?? null,
        experience_years ?? null,
        consultation_fee ?? null,
        bio ?? null,
        doctorId
      ]
    );

    await connection.commit();

    res.status(200).json({
      success: true,
      message: "Doctor updated successfully"
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Update Doctor Error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "Email, phone or license number already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update doctor"
    });
  } finally {
    if (connection) connection.release();
  }
};

// ==========================================
// DEACTIVATE DOCTOR
// ==========================================

const deleteDoctor = async (req, res) => {
  try {
    const [existing] = await pool.query(
      `SELECT d.id, d.user_id
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       WHERE d.id = ? AND u.is_active = 1`,
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found or already inactive"
      });
    }

    await pool.query(
      "UPDATE users SET is_active = 0 WHERE id = ?",
      [existing[0].user_id]
    );

    res.status(200).json({
      success: true,
      message: "Doctor deactivated successfully"
    });
  } catch (error) {
    console.error("Deactivate Doctor Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to deactivate doctor"
    });
  }
};

// ==========================================
// SEARCH DOCTORS
// ==========================================

const searchDoctors = async (req, res) => {
  try {
    const { department_id, specialization, search } = req.query;

    let sql = `
      SELECT
        d.id,
        u.full_name,
        u.email,
        u.phone,
        d.department_id,
        dep.department_name,
        d.license_number,
        d.specialization,
        d.qualification,
        d.experience_years,
        d.consultation_fee
      FROM doctors d
      JOIN users u ON d.user_id = u.id
      JOIN departments dep ON d.department_id = dep.id
      WHERE u.is_active = 1
    `;

    const params = [];

    if (department_id) {
      sql += " AND d.department_id = ?";
      params.push(department_id);
    }

    if (specialization) {
      sql += " AND d.specialization LIKE ?";
      params.push(`%${specialization}%`);
    }

    if (search) {
      sql += " AND (u.full_name LIKE ? OR d.specialization LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += " ORDER BY d.id ASC";

    const [doctors] = await pool.query(sql, params);

    res.status(200).json({
      success: true,
      count: doctors.length,
      doctors
    });
  } catch (error) {
    console.error("Search Doctors Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to search doctors"
    });
  }
};

module.exports = {
  getAllDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  searchDoctors
};
