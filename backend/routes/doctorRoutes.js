
const express = require("express");
const router = express.Router();

const {
  getAllDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  searchDoctors
} = require("../controllers/doctorController");

const {
  authenticateToken,
  authorizeRoles
} = require("../middleware/authMiddleware");

// Public routes
router.get("/", getAllDoctors);
router.get("/search", searchDoctors);
router.get("/:id", getDoctorById);

// Admin routes
router.post("/", authenticateToken, authorizeRoles("admin"), createDoctor);
router.put("/:id", authenticateToken, authorizeRoles("admin"), updateDoctor);
router.delete("/:id", authenticateToken, authorizeRoles("admin"), deleteDoctor);

module.exports = router;
