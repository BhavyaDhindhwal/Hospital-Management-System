
const express = require("express");

const router = express.Router();

const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const {
  getDashboardStats,
} = require("../controllers/dashboardController");

// Admin dashboard statistics
router.get(
  "/stats",
  authenticateToken,
  authorizeRoles("admin"),
  getDashboardStats
);

module.exports = router;
