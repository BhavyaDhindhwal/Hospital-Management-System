
const express = require("express");
const router = express.Router();

const {
  getAllAppointments,
  getAppointmentById,
  bookAppointment,
  getMyAppointments,
  getDoctorAppointments,
  updateAppointmentStatus,
  cancelAppointment,
  rescheduleAppointment,
  getBookedSlots
} = require("../controllers/appointmentController");

const {
  authenticateToken,
  authorizeRoles
} = require("../middleware/authMiddleware");

// ==========================================
// ADMIN ROUTES
// ==========================================

// Get all appointments
router.get(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  getAllAppointments
);

// ==========================================
// PATIENT ROUTES
// ==========================================

// Book appointment
router.post(
  "/",
  authenticateToken,
  authorizeRoles("patient"),
  bookAppointment
);

// Get logged-in patient's appointments
router.get(
  "/my-appointments",
  authenticateToken,
  authorizeRoles("patient"),
  getMyAppointments
);

// Cancel appointment
router.patch(
  "/:id/cancel",
  authenticateToken,
  authorizeRoles("admin", "patient"),
  cancelAppointment
);

// Reschedule appointment
router.patch(
  "/:id/reschedule",
  authenticateToken,
  authorizeRoles("admin", "patient"),
  rescheduleAppointment
);

// ==========================================
// DOCTOR ROUTES
// ==========================================

// Get logged-in doctor's appointments
router.get(
  "/doctor/my-appointments",
  authenticateToken,
  authorizeRoles("doctor"),
  getDoctorAppointments
);

// Update appointment status
router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRoles("admin", "doctor"),
  updateAppointmentStatus
);

// ==========================================
// COMMON AUTHENTICATED ROUTES
// ==========================================

// Booked time slots for a doctor on a date (keep before /:id)
router.get(
  "/booked-slots",
  authenticateToken,
  authorizeRoles("admin", "doctor", "patient"),
  getBookedSlots
);

// Get appointment by ID
router.get(
  "/:id",
  authenticateToken,
  authorizeRoles("admin", "doctor", "patient"),
  getAppointmentById
);

module.exports = router;
