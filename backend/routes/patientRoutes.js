
const express = require("express");
const router = express.Router();

const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const {
  getAllPatients,
  getPatientById,
  updatePatientStatus,
  getMyProfile,
  updateMyProfile,
} = require("../controllers/patientController");

router.use(authenticateToken);

// Patient: own profile (must come before the admin-only routes)
router.get("/me", authorizeRoles("patient"), getMyProfile);
router.put("/me", authorizeRoles("patient"), updateMyProfile);

router.use(authorizeRoles("admin"));

router.get("/", getAllPatients);
router.get("/:id", getPatientById);
router.patch("/:id/status", updatePatientStatus);

module.exports = router;
