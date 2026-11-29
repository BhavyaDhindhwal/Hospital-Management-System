
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const { pool, testDatabaseConnection } = require("./config/db");

// ==========================================
// ROUTES
// ==========================================

const authRoutes = require("./routes/authRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const medicalRecordRoutes = require("./routes/medicalRecordRoutes");
const prescriptionRoutes = require("./routes/prescriptionRoutes");
const billingRoutes = require("./routes/billingRoutes");
const admissionRoutes = require("./routes/admissionRoutes");
const medicineRoutes = require("./routes/medicineRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const patientRoutes = require("./routes/patientRoutes");

// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================

const {
  authenticateToken,
  authorizeRoles,
} = require("./middleware/authMiddleware");

// ==========================================
// EXPRESS APP
// ==========================================

const app = express();

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());

// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigins = (
  process.env.CLIENT_ORIGIN ||
  "http://localhost:5173,http://localhost:5174,http://127.0.0.1:5174"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests without Origin header
      // such as Postman and server-to-server requests.

      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error(`CORS blocked for origin: ${origin}`)
      );
    },

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],

    credentials: true,
  })
);

// ==========================================
// RATE LIMITER
// ==========================================

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_MAX) || 1000,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

app.use("/api", limiter);

// Stricter limit only for login / register (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX) || 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

// ==========================================
// BODY PARSER
// ==========================================

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));

// ==========================================
// HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Hospital Management System API is running",
    version: "1.0.0",
    database: "MySQL",
    status: "Active",
  });
});

// ==========================================
// DATABASE CHECK
// ==========================================

app.get("/api/db-check", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT DATABASE() AS databaseName, NOW() AS serverTime"
    );

    res.status(200).json({
      success: true,
      message: "Database connected successfully",
      database: rows[0].databaseName,
      serverTime: rows[0].serverTime,
    });
  } catch (error) {
    console.error("Database Check Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

app.use("/api/auth", authRoutes);

// ==========================================
// USER PROFILE
// ==========================================

app.get(
  "/api/auth/profile",
  authenticateToken,
  async (req, res) => {
    try {
      const [users] = await pool.query(
        `SELECT
          u.id,
          u.full_name,
          u.email,
          u.phone,
          u.is_active,
          r.role_name AS role
        FROM users u
        JOIN roles r ON u.role_id = r.id
        WHERE u.id = ?`,
        [req.user.id]
      );

      if (users.length === 0 || !users[0].is_active) {
        return res.status(404).json({
          success: false,
          message: "User not found or account inactive",
        });
      }

      res.status(200).json({
        success: true,
        message: "Profile fetched successfully",
        user: users[0],
      });
    } catch (error) {
      console.error("Profile Error:", error.message);

      res.status(500).json({
        success: false,
        message: "Failed to fetch profile",
      });
    }
  }
);

// ==========================================
// ROLE AUTHORIZATION TEST ROUTES
// ==========================================

app.get(
  "/api/auth/admin-test",
  authenticateToken,
  authorizeRoles("admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Admin access granted",
      user: req.user,
    });
  }
);

app.get(
  "/api/auth/doctor-test",
  authenticateToken,
  authorizeRoles("doctor"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Doctor access granted",
      user: req.user,
    });
  }
);

app.get(
  "/api/auth/patient-test",
  authenticateToken,
  authorizeRoles("patient"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Patient access granted",
      user: req.user,
    });
  }
);

// ==========================================
// DEPARTMENT MANAGEMENT
// ==========================================

app.use("/api/departments", departmentRoutes);

// ==========================================
// DOCTOR MANAGEMENT
// ==========================================

app.use("/api/doctors", doctorRoutes);

// ==========================================
// APPOINTMENT MANAGEMENT
// ==========================================

app.use("/api/appointments", appointmentRoutes);

// ==========================================
// MEDICAL RECORD MANAGEMENT
// ==========================================

app.use("/api/medical-records", medicalRecordRoutes);

// ==========================================
// PRESCRIPTION MANAGEMENT
// ==========================================

app.use("/api/prescriptions", prescriptionRoutes);

// ==========================================
// BILLING MANAGEMENT
// ==========================================

app.use("/api/billing", billingRoutes);

// ==========================================
// ROOM & ADMISSION MANAGEMENT
// ==========================================

app.use("/api/admissions", admissionRoutes);

// ==========================================
// PHARMACY / MEDICINE MANAGEMENT
// ==========================================

app.use("/api/medicines", medicineRoutes);

// ==========================================
// DASHBOARD MANAGEMENT
// ==========================================

app.use("/api/dashboard", dashboardRoutes);

// ==========================================
// PATIENT MANAGEMENT
// ==========================================

app.use("/api/patients", patientRoutes);

// ==========================================
// 404 NOT FOUND
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error("Global Error:", err.message);

  if (res.headersSent) {
    return next(err);
  }

  // CORS errors
  if (
    err.message &&
    err.message.startsWith("CORS blocked")
  ) {
    return res.status(403).json({
      success: false,
      message: err.message,
    });
  }

  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Internal Server Error",
  });
});

// ==========================================
// START SERVER
// ==========================================

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await testDatabaseConnection();

    app.listen(PORT, () => {
      console.log("----------------------------------");
      console.log("HOSPITAL MANAGEMENT SYSTEM");
      console.log("----------------------------------");
      console.log("MySQL Connected Successfully!");
      console.log(`Server running on port ${PORT}`);
      console.log(`URL: http://localhost:${PORT}`);

      console.log(
        `Allowed frontend origins: ${allowedOrigins.join(", ")}`
      );

      console.log("----------------------------------");
      console.log("Available Modules:");
      console.log("1. Authentication");
      console.log("2. Department Management");
      console.log("3. Doctor Management");
      console.log("4. Appointment Management");
      console.log("5. Medical Records Management");
      console.log("6. Prescription Management");
      console.log("7. Billing Management");
      console.log("8. Room & Admission Management");
      console.log("9. Pharmacy / Medicine Management");
      console.log("10. Admin Dashboard");
      console.log("11. Patient Management");
      console.log("----------------------------------");
    });
  } catch (error) {
    console.error(
      "Unable to start server:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
