
const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const generateToken = require("../utils/generateToken");

// REGISTER PATIENT
const register = async (req, res, next) => {
  try {
    const { full_name, email, phone, password } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email and password are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check existing email
    const [existingUser] = await pool.execute(
      "SELECT id FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    // Get Patient role
    const [roles] = await pool.execute(
      "SELECT id FROM roles WHERE role_name = 'patient' LIMIT 1"
    );

    if (roles.length === 0) {
      return res.status(500).json({
        success: false,
        message: "Patient role is not configured"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [userResult] = await connection.execute(
        `INSERT INTO users
         (role_id, full_name, email, phone, password_hash)
         VALUES (?, ?, ?, ?, ?)`,
        [
          roles[0].id,
          full_name.trim(),
          normalizedEmail,
          phone?.trim() || null,
          hashedPassword
        ]
      );

      await connection.execute(
        "INSERT INTO patients (user_id) VALUES (?)",
        [userResult.insertId]
      );

      await connection.commit();

      const user = {
        id: userResult.insertId,
        full_name: full_name.trim(),
        email: normalizedEmail,
        role: "patient"
      };

      const token = generateToken(user);

      return res.status(201).json({
        success: true,
        message: "Patient registered successfully",
        token,
        user
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    next(error);
  }
};

// LOGIN
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [users] = await pool.execute(
      `SELECT
         u.id,
         u.full_name,
         u.email,
         u.password_hash,
         u.is_active,
         r.role_name AS role
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       WHERE u.email = ?
       LIMIT 1`,
      [normalizedEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const user = users[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive"
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login };
