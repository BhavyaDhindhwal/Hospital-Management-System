
const express = require("express");
const router = express.Router();

const {
  getMyPrescriptions,
  getPrescriptionById,
  getAllPrescriptions,
  createPrescription
} = require("../controllers/prescriptionController");

const {
  authenticateToken,
  authorizeRoles
} = require("../middleware/authMiddleware");

// ==========================================
// PRESCRIPTION ROUTES
// ==========================================

// Get logged-in patient's or doctor's prescriptions
router.get(
  "/my-records",
  authenticateToken,
  authorizeRoles("doctor", "patient"),
  getMyPrescriptions
);

// Get all prescriptions (Admin only)
router.get(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  getAllPrescriptions
);

// Create prescription (Doctor only)
router.post(
  "/",
  authenticateToken,
  authorizeRoles("doctor"),
  createPrescription
);

// Get prescription details by ID
router.get(
  "/:id",
  authenticateToken,
  authorizeRoles("admin", "doctor", "patient"),
  getPrescriptionById
);

module.exports = router;
