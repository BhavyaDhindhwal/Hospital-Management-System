
const express = require("express");
const router = express.Router();

const {
  getAllMedicalRecords,
  getMedicalRecordById,
  getMyMedicalRecords,
  createMedicalRecord,
  updateMedicalRecord,
  deleteMedicalRecord
} = require("../controllers/medicalRecordController");

const {
  authenticateToken,
  authorizeRoles
} = require("../middleware/authMiddleware");

// ==========================================
// MEDICAL RECORD ROUTES
// ==========================================

// Get all medical records (Admin only)
router.get(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  getAllMedicalRecords
);

// Get logged-in user's medical records (Doctor / Patient)
router.get(
  "/my-records",
  authenticateToken,
  authorizeRoles("doctor", "patient"),
  getMyMedicalRecords
);

// Create medical record (Doctor only)
router.post(
  "/",
  authenticateToken,
  authorizeRoles("doctor"),
  createMedicalRecord
);

// Get medical record by ID
router.get(
  "/:id",
  authenticateToken,
  authorizeRoles("admin", "doctor", "patient"),
  getMedicalRecordById
);

// Update medical record (Doctor only)
router.put(
  "/:id",
  authenticateToken,
  authorizeRoles("doctor"),
  updateMedicalRecord
);

// Delete medical record (Admin only)
router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles("admin"),
  deleteMedicalRecord
);

module.exports = router;
