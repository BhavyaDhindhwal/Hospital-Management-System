
const express = require("express");
const router = express.Router();

const {
  getAllRooms,
  getRoomById,
  createRoom,
  updateRoom,
  getAllAdmissions,
  getMyAdmissions,
  getAdmissionById,
  admitPatient,
  dischargePatient
} = require("../controllers/admissionController");

const {
  authenticateToken,
  authorizeRoles
} = require("../middleware/authMiddleware");

// Room routes
router.get(
  "/rooms",
  authenticateToken,
  getAllRooms
);

router.get(
  "/rooms/:id",
  authenticateToken,
  getRoomById
);

router.post(
  "/rooms",
  authenticateToken,
  authorizeRoles("admin"),
  createRoom
);

router.put(
  "/rooms/:id",
  authenticateToken,
  authorizeRoles("admin"),
  updateRoom
);

// Admission routes
router.get(
  "/my-records",
  authenticateToken,
  authorizeRoles("patient", "doctor"),
  getMyAdmissions
);

router.get(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  getAllAdmissions
);

router.post(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  admitPatient
);

router.get(
  "/:id",
  authenticateToken,
  authorizeRoles("admin", "doctor", "patient"),
  getAdmissionById
);

router.put(
  "/:id/discharge",
  authenticateToken,
  authorizeRoles("admin"),
  dischargePatient
);

module.exports = router;
